// lib/anon/imageGuard.ts
// ----------------------------------------------------------------------------
// Upload validation + sanitisation for anonymous requests.
//
// Three jobs:
//   1. Reject anything that is not a real, reasonably sized image BEFORE any
//      quota is spent or any model is started.
//   2. Defuse decompression bombs (a 2KB file can decode to gigapixels).
//   3. Re-encode through sharp at a bounded working size. Re-encoding strips
//      EXIF/GPS metadata and any embedded payload, and caps what we send to
//      the model provider — which is what actually bounds AI cost.
// ----------------------------------------------------------------------------
import sharp from "sharp";
import type { AnonConfig } from "@/lib/anon/config";

export type ImageGuardError =
  | "FILE_TOO_LARGE"
  | "UNSUPPORTED_TYPE"
  | "INVALID_IMAGE"
  | "IMAGE_TOO_LARGE";

export type ImageGuardResult =
  | {
      ok: true;
      /** Sanitised bytes, ready to hand to the model provider. */
      buffer: Buffer;
      mimeType: "image/jpeg" | "image/png";
      width: number;
      height: number;
    }
  | { ok: false; code: ImageGuardError };

/** Absolute decode ceilings — well above any legitimate scan, far below a bomb. */
const MAX_PIXELS = 50_000_000; // 50 MP
const MAX_EDGE = 12_000;

export async function guardAnonymousImage(
  input: ArrayBuffer | Buffer,
  declaredType: string | undefined,
  cfg: AnonConfig,
): Promise<ImageGuardResult> {
  const buffer = Buffer.isBuffer(input) ? input : Buffer.from(input);

  if (buffer.byteLength === 0) return { ok: false, code: "INVALID_IMAGE" };
  if (buffer.byteLength > cfg.maxFileBytes) {
    return { ok: false, code: "FILE_TOO_LARGE" };
  }
  if (declaredType && !cfg.acceptedMimeTypes.includes(declaredType)) {
    return { ok: false, code: "UNSUPPORTED_TYPE" };
  }

  let pipeline: sharp.Sharp;
  let metadata: sharp.Metadata;
  try {
    pipeline = sharp(buffer, { failOn: "none", limitInputPixels: MAX_PIXELS });
    metadata = await pipeline.metadata();
  } catch {
    return { ok: false, code: "INVALID_IMAGE" };
  }

  const width = metadata.width ?? 0;
  const height = metadata.height ?? 0;
  const format = metadata.format ?? "";

  if (!width || !height) return { ok: false, code: "INVALID_IMAGE" };

  // Trust the decoded format, not the client-declared content type.
  if (!["jpeg", "jpg", "png", "webp"].includes(format)) {
    return { ok: false, code: "UNSUPPORTED_TYPE" };
  }

  if (width > MAX_EDGE || height > MAX_EDGE || width * height > MAX_PIXELS) {
    return { ok: false, code: "IMAGE_TOO_LARGE" };
  }

  // Working size: the configured hard ceiling, never exceeded.
  const target = Math.max(
    256,
    Math.min(cfg.processDimension, cfg.maxInputDimension),
  );
  const hasAlpha = Boolean(metadata.hasAlpha);

  try {
    let work = pipeline.rotate(); // apply EXIF orientation, then drop metadata

    if (Math.max(width, height) > target) {
      work = work.resize({
        width: target,
        height: target,
        fit: "inside",
        withoutEnlargement: true,
      });
    }

    const encoded = hasAlpha
      ? await work.png({ compressionLevel: 9 }).toBuffer({
          resolveWithObject: true,
        })
      : await work
          .jpeg({ quality: 88, mozjpeg: true })
          .toBuffer({ resolveWithObject: true });

    return {
      ok: true,
      buffer: encoded.data,
      mimeType: hasAlpha ? "image/png" : "image/jpeg",
      width: encoded.info.width,
      height: encoded.info.height,
    };
  } catch {
    return { ok: false, code: "INVALID_IMAGE" };
  }
}

/**
 * Data URI for the model provider. Anonymous originals are handed straight to
 * Replicate and are never written to our own storage.
 */
export function toDataUri(buffer: Buffer, mimeType: string): string {
  return `data:${mimeType};base64,${buffer.toString("base64")}`;
}
