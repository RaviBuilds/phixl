// lib/lab/image.ts
// Client-only: decode a photo, rotate/crop it onto a canvas, and encode the
// result. All local; nothing here talks to a server.
import { cropRect, fitWithin, type CropPreset } from "./ops";

export type Rotation = 0 | 90 | 180 | 270;
export type ExportFormat = "jpeg" | "png" | "webp";

export const MAX_INPUT_BYTES = 60 * 1024 * 1024;
export const MAX_INPUT_PIXELS = 100_000_000;

export interface Decoded {
  source: ImageBitmap | HTMLImageElement;
  width: number;
  height: number;
  close: () => void;
}

export async function decodeImage(file: File): Promise<Decoded> {
  // createImageBitmap applies the EXIF orientation, so phone photos are upright.
  if (typeof createImageBitmap === "function") {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: "from-image" });
      return { source: bmp, width: bmp.width, height: bmp.height, close: () => bmp.close() };
    } catch {
      /* fall through to <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    await img.decode();
    return {
      source: img,
      width: img.naturalWidth,
      height: img.naturalHeight,
      close: () => URL.revokeObjectURL(url),
    };
  } catch (e) {
    URL.revokeObjectURL(url);
    throw e;
  }
}

/** Largest long edge the current device can safely export. */
export function deviceMaxEdge(): number {
  if (typeof navigator === "undefined") return 4096;
  const ua = navigator.userAgent;
  const iOS = /iP(hone|ad|od)/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  // iOS Safari limits a canvas to ~16.7 million pixels.
  if (iOS) return 4096;
  const mem = (navigator as Navigator & { deviceMemory?: number }).deviceMemory ?? 4;
  return mem <= 2 ? 4096 : 8192;
}

function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  return c;
}

/**
 * Rotate, then crop, then scale so the long edge is at most `maxEdge`.
 * Returns a fresh canvas.
 */
export function renderBase(
  d: Decoded,
  rotation: Rotation,
  crop: CropPreset,
  maxEdge: number,
): HTMLCanvasElement {
  const swap = rotation === 90 || rotation === 270;
  const ow = swap ? d.height : d.width;
  const oh = swap ? d.width : d.height;

  const rect = cropRect(ow, oh, crop);
  const target = fitWithin(rect.w, rect.h, maxEdge);
  const scale = target.w / rect.w;

  // Stage 1: the oriented image at output scale.
  const sw = Math.max(1, Math.round(ow * scale));
  const sh = Math.max(1, Math.round(oh * scale));
  const oriented = makeCanvas(sw, sh);
  const ctx = oriented.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.translate(sw / 2, sh / 2);
  ctx.rotate((rotation * Math.PI) / 180);
  const dw = swap ? sh : sw;
  const dh = swap ? sw : sh;
  ctx.drawImage(d.source, -dw / 2, -dh / 2, dw, dh);

  if (crop === "original") return oriented;

  // Stage 2: crop.
  const out = makeCanvas(target.w, target.h);
  out
    .getContext("2d")!
    .drawImage(oriented, Math.round(rect.x * scale), Math.round(rect.y * scale), target.w, target.h, 0, 0, target.w, target.h);
  return out;
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  format: ExportFormat,
  quality: number,
): Promise<Blob> {
  const type = { jpeg: "image/jpeg", png: "image/png", webp: "image/webp" }[format];
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Could not encode the image."))),
      type,
      format === "png" ? undefined : quality,
    );
  });
}

export function downloadName(original: string, format: ExportFormat): string {
  const base = original.replace(/\.[^.]+$/, "").replace(/[^A-Za-z0-9_-]+/g, "-").replace(/^-+|-+$/g, "");
  const ext = format === "jpeg" ? "jpg" : format;
  return `${base || "photo"}-phixl.${ext}`;
}

export function formatBytes(n: number): string {
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}
