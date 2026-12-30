// lib/restorationPipeline.ts
// ----------------------------------------------------------------------------
// The shared, server-only restoration pipeline.
//
// Extracted verbatim from actions/restoreAction.ts so that the authenticated
// (credit-based) flow and the anonymous free flow run the EXACT same model
// chain instead of drifting into two implementations:
//
//   Stage 1  Physical damage repair (Microsoft) ......... if plan.repairScratches
//   Stage 2  High-fidelity face enhancement (CodeFormer)  if plan.faceRestore
//   Stage 3  Colorization (DDColor) .................... if plan.colorize
//
// Each stage takes an image reference in (an https URL or a data URI) and
// produces a URL out, so stages can be threaded together. Stage 1/2 failures
// abort; Stage 3 failure degrades gracefully to the Stage 2 output.
//
// Replicate is only ever constructed here and in other server modules — the
// token never reaches the browser.
// ----------------------------------------------------------------------------
import Replicate from "replicate";
import {
  analyzeImageBuffer,
  buildRestorationPlan,
  SAFE_DEFAULT_PLAN,
  type RestorationPlan,
} from "@/lib/restorationPlan";
import { detectFaces } from "@/actions/qualityActions";

// The base URL is overridable (REPLICATE_API_BASE_URL) for self-hosted proxies
// and for end-to-end testing against a local stand-in. Unset = the real API.
const replicate = new Replicate({
  auth: process.env.REPLICATE_API_TOKEN,
  ...(process.env.REPLICATE_API_BASE_URL
    ? { baseUrl: process.env.REPLICATE_API_BASE_URL }
    : {}),
});

// ============================================================================
// MODEL ENDPOINTS (pinned version hashes for reproducibility)
// ============================================================================
export const SCRATCH_MODEL =
  "microsoft/bringing-old-photos-back-to-life:c75db81db6cbd809d93cc3b7e7a088a351a3349c9fa02b6d393e35e0d51ba799";
export const FACE_MODEL =
  "sczhou/codeformer:7de2ea26c616d5bf2245ad0d5e24f0ff9a6204578a5c876db53142edd9d2cd56";
export const COLOR_MODEL =
  "piddnad/ddcolor:ca494ba129e44e45f661d6ece83c4c98a9a7c774309beca01429b58fce8aa695";

// CodeFormer fidelity is HARDCODED high. This is the fix for the "plastic face"
// / age-progression bug: a low fidelity lets CodeFormer invent a new AI face
// (adult features on babies, wax-like skin). 0.8 forces it to respect the
// original identity, age, and skin texture. Do not lower this.
export const CODEFORMER_FIDELITY = 0.8;

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Coarse progress labels the UI can map to copy. */
export type PipelineStage =
  | "analyzing"
  | "repairing"
  | "enhancing"
  | "coloring"
  | "finalizing";

// ============================================================================
// Safely extract a usable image URL from a Replicate output.
// Never assume the output is a bare string. Different models return:
//   - a bare URL string                    -> "https://..."
//   - an array of URLs (e.g. CodeFormer)   -> ["https://..."]
//   - a FileOutput-like object w/ .url()   -> { url: () => URL }
//   - an object wrapping the url           -> { output: "https://..." }
// Throws if no valid http(s) URL can be resolved.
// ============================================================================
export function extractImageUrl(output: unknown): string {
  const visit = (value: unknown): string | null => {
    if (value == null) return null;

    if (typeof value === "string") {
      return value.startsWith("http") ? value : null;
    }

    if (value instanceof URL) {
      return visit(value.toString());
    }

    if (Array.isArray(value)) {
      // Walk from the end: most models place the final/highest-res asset last.
      for (let i = value.length - 1; i >= 0; i--) {
        const found = visit(value[i]);
        if (found) return found;
      }
      return null;
    }

    if (typeof value === "object") {
      const obj = value as Record<string, unknown>;

      // replicate's FileOutput exposes a .url() method.
      if (typeof obj.url === "function") {
        try {
          const found = visit((obj.url as () => unknown)());
          if (found) return found;
        } catch {
          /* fall through to key probing */
        }
      }

      for (const key of ["url", "image", "output", "video", "file"]) {
        if (key in obj) {
          const found = visit(obj[key]);
          if (found) return found;
        }
      }
    }

    return null;
  };

  const url = visit(output);
  if (!url) {
    throw new Error("Invalid AI output: no usable image URL was returned.");
  }
  return url;
}

// ============================================================================
// runModel — run ONE Replicate model to completion and return the resolved
// output image URL. Throws on start failure (with 429 backoff), timeout, or a
// failed/canceled prediction.
// ============================================================================
export async function runModel(
  modelEndpoint: string,
  input: Record<string, unknown>,
  label: string,
  {
    timeoutMs = 240_000,
    maxRetries = 4,
  }: { timeoutMs?: number; maxRetries?: number } = {},
): Promise<string> {
  const hasVersion = modelEndpoint.includes(":");
  const createArgs = hasVersion
    ? { version: modelEndpoint.split(":")[1] }
    : { model: modelEndpoint as `${string}/${string}` };

  // --- Start the prediction, backing off on rate limits (HTTP 429) ---
  let prediction;
  let attempt = 0;
  for (;;) {
    try {
      prediction = await replicate.predictions.create({ ...createArgs, input });
      break;
    } catch (err: unknown) {
      const msg = String(err instanceof Error ? err.message : err);
      if (msg.includes("429") && attempt < maxRetries) {
        const wait = Math.min(8000 * Math.pow(1.5, attempt), 30_000);
        console.warn(
          `[runModel:${label}] rate limited; retrying in ${Math.round(wait)}ms`,
        );
        await sleep(wait);
        attempt++;
        continue;
      }
      throw new Error(`[${label}] failed to start: ${msg}`);
    }
  }

  // --- Poll until the prediction reaches a terminal state ---
  const start = Date.now();
  while (
    prediction.status !== "succeeded" &&
    prediction.status !== "failed" &&
    prediction.status !== "canceled"
  ) {
    if (Date.now() - start > timeoutMs) {
      throw new Error(`[${label}] timed out after ${timeoutMs}ms`);
    }
    await sleep(2500);
    prediction = await replicate.predictions.get(prediction.id);
  }

  if (prediction.status !== "succeeded") {
    throw new Error(
      `[${label}] ${prediction.status}: ${prediction.error ?? "unknown error"}`,
    );
  }

  // Safely resolve the output URL (string | array | object) for the next stage.
  return extractImageUrl(prediction.output);
}

function freshDefaultPlan(): RestorationPlan {
  return { ...SAFE_DEFAULT_PLAN, reasons: [...SAFE_DEFAULT_PLAN.reasons] };
}

/**
 * Stage A triage from an already-decoded buffer (anonymous flow: the upload
 * never leaves memory, so there is nothing to re-fetch).
 */
export function buildPlanFromBuffer(buffer: Buffer): Promise<RestorationPlan> {
  return analyzeImageBuffer(buffer)
    .then(buildRestorationPlan)
    .catch((error: unknown) => {
      console.error(
        "[buildPlanFromBuffer] analysis failed, using safe defaults:",
        error instanceof Error ? error.message : error,
      );
      return freshDefaultPlan();
    });
}

/**
 * Stage A triage for an image we only have a URL for (authenticated flow).
 * Always returns a usable plan (safe defaults on failure). When
 * `detectFacesEnabled` is true, face restoration is gated on actual detection.
 */
export async function buildPlanFromUrl(
  imageUrl: string,
  { detectFacesEnabled = true }: { detectFacesEnabled?: boolean } = {},
): Promise<RestorationPlan> {
  let plan = freshDefaultPlan();

  try {
    const res = await fetch(imageUrl);
    if (res.ok) {
      const buf = Buffer.from(await res.arrayBuffer());
      plan = buildRestorationPlan(await analyzeImageBuffer(buf));
    } else {
      console.warn(
        `[buildPlanFromUrl] could not fetch image for analysis (HTTP ${res.status}); using safe defaults.`,
      );
    }
  } catch (error: unknown) {
    console.error(
      "[buildPlanFromUrl] analysis failed, using safe defaults:",
      error instanceof Error ? error.message : error,
    );
  }

  if (detectFacesEnabled) {
    // Gate face restoration on actual detection (degrades to "assume faces").
    try {
      const faces = await detectFaces(imageUrl);
      plan.faceRestore = faces.hasFaces;
      plan.reasons.push(
        faces.confident
          ? `Face detection: ${faces.faceCount} face(s) → faceRestore=${faces.hasFaces}.`
          : `Face detection unavailable → faceRestore defaulted to ${faces.hasFaces}.`,
      );
    } catch (error: unknown) {
      console.error(
        "[buildPlanFromUrl] face detection failed:",
        error instanceof Error ? error.message : error,
      );
    }
  }

  return plan;
}

export interface RunStagesOptions {
  /** Per-stage timeout. Anonymous runs use a tighter budget. */
  stageTimeoutMs?: number;
  /** Progress callback for staged UI messaging. */
  onStage?: (stage: PipelineStage) => void;
}

export interface RunStagesResult {
  imageUrl: string;
  colorizationDegraded: boolean;
}

/**
 * Run stages 1→3 against `imageInput` (https URL or data URI).
 * Throws when the CORE restoration (stage 1/2) fails — callers must treat that
 * as "no charge". Colorization failure degrades instead of throwing.
 */
export async function runRestorationStages(
  imageInput: string,
  plan: RestorationPlan,
  { stageTimeoutMs, onStage }: RunStagesOptions = {},
): Promise<RunStagesResult> {
  const timeout = stageTimeoutMs ? { timeoutMs: stageTimeoutMs } : undefined;
  let currentImageUrl = imageInput;
  let colorizationDegraded = false;

  // --- Stage 1: Physical Damage Repair (the scratch pass) ---
  // CodeFormer is a FACE enhancer, not a damage remover — paper cracks and
  // creases must be repaired here first, before faces are touched.
  if (plan.repairScratches) {
    onStage?.("repairing");
    currentImageUrl = await runModel(
      SCRATCH_MODEL,
      { image: currentImageUrl, HR: true, with_scratch: true },
      "Stage 1: Physical Damage Repair",
      timeout,
    );
  }

  // --- Stage 2: High-Fidelity Face Enhancement (the face pass) ---
  // codeformer_fidelity is strictly 0.8 to preserve identity/age/texture.
  if (plan.faceRestore) {
    onStage?.("enhancing");
    currentImageUrl = await runModel(
      FACE_MODEL,
      {
        image: currentImageUrl,
        codeformer_fidelity: CODEFORMER_FIDELITY,
        background_enhance: true,
        face_upsample: true,
        upscale: 2,
      },
      "Stage 2: High-Fidelity Face Enhancement",
      timeout,
    );
  }

  // --- Stage 3: Colorization (optional, degrades on failure) ---
  if (plan.colorize) {
    onStage?.("coloring");
    try {
      currentImageUrl = await runModel(
        COLOR_MODEL,
        { image: currentImageUrl },
        "Stage 3: Colorization",
        timeout,
      );
    } catch (error: unknown) {
      colorizationDegraded = true;
      console.error(
        "[runRestorationStages] colorization failed; degrading to Stage 2 output:",
        error instanceof Error ? error.message : error,
      );
      // currentImageUrl intentionally left as the Stage 2 result.
    }
  }

  return { imageUrl: currentImageUrl, colorizationDegraded };
}
