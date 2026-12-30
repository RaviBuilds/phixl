// lib/anon/runJob.ts
// ----------------------------------------------------------------------------
// The anonymous restoration worker.
//
// Runs AFTER the HTTP response is sent (see `after()` in the route), so the
// browser holds a job id it can poll — a refresh mid-restoration recovers
// instead of losing the run, and no request sits open for minutes.
//
// Privacy note that the marketing copy depends on: the uploaded original is
// handed to the model provider as an in-memory data URI and is NEVER written to
// our storage. Only the finished, watermarked result is persisted, so the
// visitor can download it.
//
// Cost note: a failed run RELEASES the reserved allowance — we never burn a
// visitor's one free restoration on our own failure.
// ----------------------------------------------------------------------------
import sharp from "sharp";
import { getAnonConfig } from "@/lib/anon/config";
import { getAnonStore } from "@/lib/anon/store";
import {
  buildPlanFromBuffer,
  runRestorationStages,
} from "@/lib/restorationPipeline";
import { applyWatermark } from "@/lib/watermark";

export interface AnonJobInput {
  jobId: string;
  /** Sanitised upload, encoded for the model provider. */
  imageDataUri: string;
  /** Same bytes, used for local triage (no extra network round trip). */
  buffer: Buffer;
}

export async function runAnonymousRestoration({
  jobId,
  imageDataUri,
  buffer,
}: AnonJobInput): Promise<void> {
  const cfg = getAnonConfig();
  const store = getAnonStore();

  try {
    // Stage A: triage from the buffer we already hold. Face detection is
    // deliberately skipped for anonymous runs: it is an extra paid model call
    // and the plan's default (face restore on) is the right call for old
    // family photos.
    const plan = await buildPlanFromBuffer(buffer);
    console.log(`[anon:${jobId}] plan:`, plan.reasons);

    const staged = await runRestorationStages(imageDataUri, plan, {
      stageTimeoutMs: cfg.stageTimeoutMs,
    });

    // Fetch the finished image from the provider (its URLs are short-lived, so
    // we must persist our own copy) and normalise it.
    const response = await fetch(staged.imageUrl);
    if (!response.ok) {
      throw new Error(`failed to download result (HTTP ${response.status})`);
    }

    let output: Buffer = Buffer.from(
      (await response.arrayBuffer()) as ArrayBuffer,
    );
    if (output.length === 0) throw new Error("provider returned an empty image");

    output = Buffer.from(
      await sharp(output).png({ compressionLevel: 6 }).toBuffer(),
    );

    // Free output is watermarked — identical treatment to the free plan for
    // signed-in users. Paid credits remove it.
    output = Buffer.from(await applyWatermark(output));

    const resultUrl = await store.putResult(jobId, output, "image/png");

    await store.updateJob(jobId, { status: "succeeded", resultUrl });
    console.log(
      `[anon:${jobId}] succeeded (colorizationDegraded=${staged.colorizationDegraded})`,
    );
  } catch (error) {
    // Log the real cause server-side; the client only ever sees a code.
    console.error(
      `[anon:${jobId}] restoration failed:`,
      error instanceof Error ? error.message : error,
    );
    await store
      .updateJob(jobId, { status: "failed", errorCode: "PROCESSING_FAILED" })
      .catch(() => {});
    // Our failure must not consume the visitor's free restoration.
    await store.releaseUsage(jobId).catch(() => {});
  }
}
