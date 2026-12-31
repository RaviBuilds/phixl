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
import { getSupabaseAdmin } from "@/lib/supabase/admin";
import { refundJob, reserveJob, settleJob } from "@/lib/credits";
import { downloadResultImage } from "@/lib/safeFetch";
import { hasImageExtension, isOwnedPath } from "@/lib/storagePaths";

// ============================================================================
// restorePhoto: the signed-in, credit-based restoration.
//
// Order of operations (this is the contract the tests and the refund policy
// rely on):
//   1. Authenticate; the caller only names a file, never a user or a price.
//   2. Validate that the file is the caller's own and really is an image.
//   3. RESERVE one credit atomically in Postgres (reserve_job). From here on a
//      job row exists and the credit is spent.
//   4. Run the model chain. Any failure REFUNDS the reservation, exactly once.
//   5. Persist the result, settle the job, delete the original upload.
//
// If this process dies between 3 and 5, the job stays "reserved" and the next
// reserve_job call (or the daily sweep) refunds it.
// ============================================================================

const ORIGINALS_BUCKET = "restoration_images";
const RESULTS_BUCKET = "restored_images";
const MAX_ORIGINAL_BYTES = 15 * 1024 * 1024;
const MAX_ORIGINAL_EDGE = 6000;
const SIGNED_URL_SECONDS = 60 * 60;

type RestoreFailure = { success: false; error: string };

const fail = (error: string): RestoreFailure => ({ success: false, error });

export async function restorePhoto(imagePath: string) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return fail("Please sign in to continue.");

  // 2. The path comes from the browser: it must be inside the caller's folder.
  if (!isOwnedPath(imagePath, user.id) || !hasImageExtension(imagePath)) {
    return fail("That upload could not be found.");
  }

  const admin = getSupabaseAdmin();

  // 2b. Look at the file before spending anything.
  const { data: blob, error: downloadError } = await admin.storage
    .from(ORIGINALS_BUCKET)
    .download(imagePath);
  if (downloadError || !blob) return fail("That upload could not be found.");
  if (blob.size === 0 || blob.size > MAX_ORIGINAL_BYTES) {
    await removeOriginal(imagePath);
    return fail("Images must be under 15 MB.");
  }
  try {
    const meta = await sharp(Buffer.from(await blob.arrayBuffer())).metadata();
    const okFormat = ["jpeg", "png", "webp"].includes(meta.format ?? "");
    const w = meta.width ?? 0;
    const h = meta.height ?? 0;
    if (!okFormat || w < 16 || h < 16 || w > MAX_ORIGINAL_EDGE || h > MAX_ORIGINAL_EDGE) {
      await removeOriginal(imagePath);
      return fail("Please upload a JPG, PNG or WebP photo up to 6000 px.");
    }
  } catch {
    await removeOriginal(imagePath);
    return fail("That file could not be read as an image.");
  }

  // 3. Spend the credit atomically.
  const reservation = await reserveJob(user.id);
  if (!reservation.ok) {
    if (reservation.reason === "insufficient_credits") {
      return fail("You're out of credits. Buy a pack to continue.");
    }
    if (reservation.reason === "too_many_jobs") {
      return fail("You already have restorations running. Please wait for them to finish.");
    }
    return fail("We couldn't start your restoration. You were not charged.");
  }
  const { jobId, watermark } = reservation;

  try {
    // A short-lived link so the AI provider can read the file (works whether
    // the bucket is public or private).
    const { data: signed, error: signError } = await admin.storage
      .from(ORIGINALS_BUCKET)
      .createSignedUrl(imagePath, 15 * 60);
    if (signError || !signed?.signedUrl) throw new Error("could not sign original");
    const originalUrl = signed.signedUrl;

    const plan = await buildPlanFromUrl(originalUrl);
    console.log(`[restorePhoto:${jobId}] plan:`, plan.reasons);

    // Stages 1/2 failing aborts the job. Stage 3 degrades inside the call.
    const staged = await runRestorationStages(originalUrl, plan);
    const finalImageUrl = staged.imageUrl;

    await logTelemetry(jobId, originalUrl, finalImageUrl);

    // Download (host allow-listed, size capped) -> normalise -> watermark.
    const downloaded = await downloadResultImage(extractImageUrl(finalImageUrl));
    let image: Buffer = Buffer.from(await sharp(downloaded).png({ compressionLevel: 6 }).toBuffer());
    if (watermark) image = Buffer.from(await applyWatermark(image));

    const resultPath = `${user.id}/restored-${jobId}.png`;
    const { error: uploadError } = await admin.storage
      .from(RESULTS_BUCKET)
      .upload(resultPath, image, { contentType: "image/png", upsert: false });
    if (uploadError) throw new Error(`upload failed: ${uploadError.message}`);

    const { error: insertError } = await admin
      .from("restorations")
      .insert({ user_id: user.id, image_url: resultPath });
    if (insertError) throw new Error(`record failed: ${insertError.message}`);

    await settleJob(jobId, user.id, resultPath);

    const { data: resultSigned } = await admin.storage
      .from(RESULTS_BUCKET)
      .createSignedUrl(resultPath, SIGNED_URL_SECONDS);

    revalidatePath("/dashboard", "layout");
    return {
      success: true as const,
      finalUrl: resultSigned?.signedUrl ?? "",
      plan,
      colorizationDegraded: staged.colorizationDegraded,
      watermarked: watermark,
    };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : String(err);
    console.error(`[restorePhoto:${jobId}] failed:`, message);
    await refundJob(jobId, message);
    revalidatePath("/dashboard", "layout");
    return fail("Generation failed. Your credit was returned.");
  } finally {
    // The original is only needed while the job runs.
    await removeOriginal(imagePath);
  }
}

async function removeOriginal(path: string): Promise<void> {
  try {
    await getSupabaseAdmin().storage.from(ORIGINALS_BUCKET).remove([path]);
  } catch (e) {
    console.warn("[restorePhoto] could not delete original:", e instanceof Error ? e.message : e);
  }
}

/**
 * Identity + quality logging. Never fails the run. Each check is an extra paid
 * model call, so it is off unless AI_TELEMETRY=true.
 */
async function logTelemetry(jobId: string, originalUrl: string, finalUrl: string) {
  if (process.env.AI_TELEMETRY !== "true") return;
  try {
    const id = await verifyIdentity(originalUrl, finalUrl);
    if (!id.skipped) {
      console.log(`[restorePhoto:${jobId}] identity similarity=${id.similarity.toFixed(3)} verified=${id.verified}`);
    }
  } catch {
    /* telemetry only */
  }
  try {
    const q = await scoreImageQuality(finalUrl);
    if (q) console.log(`[restorePhoto:${jobId}] quality=${q.score}/10`);
  } catch {
    /* telemetry only */
  }
}
