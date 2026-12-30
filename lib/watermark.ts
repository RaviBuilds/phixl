// lib/watermark.ts
// ----------------------------------------------------------------------------
// Free-tier watermark compositor, shared by the authenticated finalize step and
// the anonymous free flow so both produce identical output treatment.
//
// Deliberately a plain module and NOT a "use server" export: every export from
// a "use server" file becomes a callable endpoint, and image compositing is not
// something an unauthenticated caller should be able to trigger directly.
// ----------------------------------------------------------------------------
import sharp from "sharp";
import path from "path";

export async function applyWatermark(imageBuffer: Buffer): Promise<Buffer> {
  const watermarkPath = path.join(process.cwd(), "public", "watermark.svg");

  const imageMetadata = await sharp(imageBuffer).metadata();
  const baseWidth = imageMetadata.width || 2048;
  const watermarkWidth = Math.floor(baseWidth * 0.5);

  const properlySizedWatermark = await sharp(watermarkPath)
    .resize({ width: watermarkWidth })
    .png({ quality: 100 })
    .toBuffer();

  return sharp(imageBuffer)
    .composite([{ input: properlySizedWatermark, gravity: "center" }])
    .png({ quality: 100, compressionLevel: 6 })
    .toBuffer();
}
