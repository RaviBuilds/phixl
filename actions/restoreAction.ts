// actions/restoreAction.ts
"use server";

import { createClient } from "@/utils/supabase/server";
import { revalidatePath } from "next/cache";
import sharp from "sharp";
import {
  buildPlanFromUrl,
  extractImageUrl,
  runRestorationStages,
} from "@/lib/restorationPipeline";
import { applyWatermark } from "@/lib/watermark";
import { verifyIdentity, scoreImageQuality } from "@/actions/qualityActions";

// ============================================================================
// MAIN: restorePhoto — server-side, sequential, multi-stage restoration for
// SIGNED-IN users. The model chain itself lives in lib/restorationPipeline.ts
// and is shared with the anonymous free flow so the two cannot drift apart.
//
// Stage 1/2 failures ABORT (no charge). Stage 3 failure GRACEFULLY DEGRADES to
// the Stage 2 output. The credit is deducted ONLY after the whole pipeline +
// finalize succeed (see finalizeRestoration).
//
// NOTE (ops): this runs the full chain synchronously. The invoking route may
// need `export const maxDuration` raised, or a queue/webhook architecture, to
// avoid serverless timeouts in production.
// ============================================================================
export async function restorePhoto(imagePath: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { success: false as const, error: "Unauthorized" };

  // Verify credits up front, but DO NOT deduct yet.
  const { data: profile } = await supabase
    .from("profiles")
    .select("credits, plan_name")
    .eq("id", user.id)
    .single();

  if (!profile || profile.credits <= 0) {
    return { success: false as const, error: "Insufficient credits." };
  }
  const isPro = profile.plan_name?.toUpperCase() === "PRO";

  // Raw uploaded image — the starting point of the pipeline.
  const { data: publicUrlData } = supabase.storage
    .from("restoration_images")
    .getPublicUrl(imagePath);
  const originalUrl = publicUrlData.publicUrl;

  // Stage A: triage (includes face detection for signed-in runs).
  const plan = await buildPlanFromUrl(originalUrl);
  console.log("[restorePhoto] plan:", plan.reasons);

  // ------------------------------------------------------------------------
  // Stages 1 & 2 are the core restoration. A failure there ABORTS the whole
  // generation and the user is NOT charged. Stage 3 degrades internally.
  // ------------------------------------------------------------------------
  let finalImageUrl: string;
  let colorizationDegraded = false;
  try {
    const staged = await runRestorationStages(originalUrl, plan);
    finalImageUrl = staged.imageUrl;
    colorizationDegraded = staged.colorizationDegraded;
  } catch (err: unknown) {
    console.error(
      "[restorePhoto] core pipeline (Stage 1/2) failed; aborting:",
      err instanceof Error ? err.message : err,
    );
    return {
      success: false as const,
      error: "Generation failed, your credit was not charged.",
    };
  }

  // --- Identity + quality telemetry (non-blocking, never fails the run) ---
  // With fidelity pinned at 0.8 this should pass; we log drift but never fail.
  try {
    const id = await verifyIdentity(originalUrl, finalImageUrl);
    if (!id.skipped) {
      console.log(
        `[restorePhoto] identity similarity=${id.similarity.toFixed(3)} verified=${id.verified}`,
      );
      if (!id.verified) {
        console.warn(
          "[restorePhoto] identity guardrail: restored face drifted from the original.",
        );
      }
    }
  } catch (e: unknown) {
    console.warn(
      "[restorePhoto] identity check skipped:",
      e instanceof Error ? e.message : e,
    );
  }

  try {
    const q = await scoreImageQuality(finalImageUrl);
    if (q) {
      console.log(
        `[restorePhoto] final quality=${q.score}/10 (sharpness=${Math.round(q.sharpness)})`,
      );
    }
  } catch {
    /* telemetry only */
  }

  // ------------------------------------------------------------------------
  // Finalize (download → watermark → upload → record) AND deduct the credit.
  // Deduction lives inside finalizeRestoration and runs ONLY after a fully
  // successful persist — strictly after the entire pipeline completes.
  // ------------------------------------------------------------------------
  const result = await finalizeRestoration(finalImageUrl, user.id, isPro);
  if (!result.success) return result;

  return {
    success: true as const,
    finalUrl: result.finalUrl,
    plan,
    colorizationDegraded,
  };
}

// ============================================================================
// FINALIZE: download, watermark (free tier), persist, and DEDUCT the credit.
// Kept as its own step so deduction is strictly post-success and the "no
// charge on failure" guarantee holds. Returns a clean, user-safe error.
//
// SECURITY: intentionally NOT exported. Every export of a "use server" module
// is a callable endpoint, and this function takes a userId + isPro flag — if it
// were exported, a caller could persist output and mutate credits for an
// arbitrary account.
// ============================================================================
async function finalizeRestoration(
  finalReplicateOutput: unknown,
  userId: string,
  isPro: boolean,
) {
  try {
    const supabase = await createClient();

    // Defensive: resolve the real URL whether we were handed a string, an
    // array (CodeFormer), or an object.
    const finalReplicateUrl = extractImageUrl(finalReplicateOutput);

    // Download image from the final stage — and verify it actually succeeded.
    const response = await fetch(finalReplicateUrl);
    if (!response.ok) {
      throw new Error(`Failed to download AI image (HTTP ${response.status}).`);
    }
    const arrayBuffer = await response.arrayBuffer();

    let imageBuffer: Buffer = Buffer.from(arrayBuffer as ArrayBuffer);

    if (imageBuffer.length === 0) {
      throw new Error("Downloaded AI image was empty.");
    }

    // Normalize to high-quality lossless PNG.
    imageBuffer = await sharp(imageBuffer)
      .png({ quality: 100, compressionLevel: 6 })
      .toBuffer();

    // Watermark FREE-plan output.
    if (!isPro) {
      imageBuffer = await applyWatermark(imageBuffer);
    }

    const fileName = `restored-${Date.now()}.png`;
    const filePath = `${userId}/${fileName}`;

    const { error: uploadError } = await supabase.storage
      .from("restored_images")
      .upload(filePath, imageBuffer, { contentType: "image/png" });

    if (uploadError) throw new Error("Failed to upload to storage");

    const { error: insertError } = await supabase
      .from("restorations")
      .insert({ user_id: userId, image_url: filePath });

    if (insertError) throw new Error("Failed to record restoration.");

    // ========================================================================
    // DEFERRED CREDIT DEDUCTION — only after a fully successful persist.
    // ========================================================================
    const { data: profile } = await supabase
      .from("profiles")
      .select("credits")
      .eq("id", userId)
      .single();

    if (profile && profile.credits > 0) {
      await supabase
        .from("profiles")
        .update({ credits: profile.credits - 1 })
        .eq("id", userId);
    }

    const { data } = supabase.storage
      .from("restored_images")
      .getPublicUrl(filePath);

    revalidatePath("/dashboard", "layout");
    return { success: true as const, finalUrl: data.publicUrl };
  } catch (error: unknown) {
    console.error(
      "[finalizeRestoration] failed:",
      error instanceof Error ? error.message : error,
    );
    return {
      success: false as const,
      error: "Generation failed, your credit was not charged.",
    };
  }
}

// ============================================================================
// NOTE on refunds: credits are deducted only after a fully successful persist
// (see finalizeRestoration), so a failed generation never charges the user and
// the client must not auto-refund.
//
// A `refundCredit()` server action used to live here for manual corrections. It
// was REMOVED: every export of a "use server" module is a callable endpoint,
// and that one took no arguments and incremented the caller's own credits —
// any signed-in user able to invoke it could mint unlimited credits. Manual
// corrections belong in the Supabase dashboard or an authenticated admin tool,
// not in a public action.
// ============================================================================
