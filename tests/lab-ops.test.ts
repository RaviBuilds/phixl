// tests/lab-ops.test.ts
import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_SETTINGS,
  adjustTone,
  applyTone,
  autoLevels,
  cropRect,
  fitWithin,
  isNeutral,
  processPixels,
  sharpen,
  type Pixels,
} from "@/lib/lab/ops";

function solid(w: number, h: number, r: number, g: number, b: number): Pixels {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = r;
    data[i + 1] = g;
    data[i + 2] = b;
    data[i + 3] = 255;
  }
  return { data, width: w, height: h };
}

/** Horizontal gradient from `lo` to `hi` (grey). */
function gradient(w: number, h: number, lo: number, hi: number): Pixels {
  const img = solid(w, h, 0, 0, 0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = Math.round(lo + ((hi - lo) * x) / (w - 1));
      const i = (y * w + x) * 4;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
    }
  }
  return img;
}

const range = (img: Pixels) => {
  let lo = 255;
  let hi = 0;
  for (let i = 0; i < img.data.length; i += 4) {
    lo = Math.min(lo, img.data[i]);
    hi = Math.max(hi, img.data[i]);
  }
  return [lo, hi];
};

test("default settings are neutral and change nothing", () => {
  assert.equal(isNeutral(DEFAULT_SETTINGS), true);
  const img = gradient(64, 8, 30, 200);
  const before = Uint8ClampedArray.from(img.data);
  processPixels(img, DEFAULT_SETTINGS);
  assert.deepEqual(img.data, before);
});

test("auto contrast stretches a faded image to the full range", () => {
  const img = gradient(256, 4, 90, 170); // washed-out scan
  autoLevels(img, { perChannel: false, clip: 0 });
  const [lo, hi] = range(img);
  assert.ok(lo <= 2, `low end ${lo}`);
  assert.ok(hi >= 253, `high end ${hi}`);
});

test("remove cast levels each channel on its own", () => {
  // Yellow-ish cast: blue much lower than red.
  const img = solid(4, 4, 200, 180, 90);
  img.data[0] = 120; img.data[1] = 100; img.data[2] = 20; // one darker pixel
  autoLevels(img, { perChannel: true, clip: 0 });
  // The brightest value of every channel becomes 255.
  assert.equal(img.data[4], 255);
  assert.equal(img.data[5], 255);
  assert.equal(img.data[6], 255);
});

test("a flat image is left alone by auto levels", () => {
  const img = solid(8, 8, 120, 120, 120);
  autoLevels(img, { perChannel: true });
  assert.equal(img.data[0], 120);
});

test("brightness and contrast move values the right way", () => {
  const up = solid(2, 2, 100, 100, 100);
  adjustTone(up, { brightness: 30, contrast: 0, shadows: 0, saturation: 0, warmth: 0 });
  assert.ok(up.data[0] > 100);

  const down = solid(2, 2, 100, 100, 100);
  adjustTone(down, { brightness: -30, contrast: 0, shadows: 0, saturation: 0, warmth: 0 });
  assert.ok(down.data[0] < 100);

  const hard = gradient(16, 2, 100, 160);
  adjustTone(hard, { brightness: 0, contrast: 60, shadows: 0, saturation: 0, warmth: 0 });
  const [lo, hi] = range(hard);
  assert.ok(hi - lo > 60, "contrast widens the spread");
});

test("shadow lift brightens darks more than lights", () => {
  const dark = solid(2, 2, 40, 40, 40);
  const light = solid(2, 2, 220, 220, 220);
  adjustTone(dark, { brightness: 0, contrast: 0, shadows: 60, saturation: 0, warmth: 0 });
  adjustTone(light, { brightness: 0, contrast: 0, shadows: 60, saturation: 0, warmth: 0 });
  assert.ok(dark.data[0] - 40 > light.data[0] - 220);
  assert.ok(dark.data[0] > 40);
});

test("removing all saturation gives grey; warmth shifts red vs blue", () => {
  const img = solid(2, 2, 200, 100, 50);
  adjustTone(img, { brightness: 0, contrast: 0, shadows: 0, saturation: -100, warmth: 0 });
  assert.equal(img.data[0], img.data[1]);
  assert.equal(img.data[1], img.data[2]);

  const warm = solid(2, 2, 120, 120, 120);
  adjustTone(warm, { brightness: 0, contrast: 0, shadows: 0, saturation: 0, warmth: 50 });
  assert.ok(warm.data[0] > warm.data[2]);
});

test("tone modes: b&w is neutral, sepia is warm, cool is blue", () => {
  const bw = solid(2, 2, 200, 100, 50);
  applyTone(bw, "bw");
  assert.equal(bw.data[0], bw.data[1]);
  assert.equal(bw.data[1], bw.data[2]);

  const sepia = solid(2, 2, 128, 128, 128);
  applyTone(sepia, "sepia");
  assert.ok(sepia.data[0] > sepia.data[1] && sepia.data[1] > sepia.data[2]);

  const cool = solid(2, 2, 128, 128, 128);
  applyTone(cool, "cool");
  assert.ok(cool.data[2] > cool.data[0]);
});

test("sharpen leaves flat areas alone and strengthens edges", () => {
  const flat = solid(16, 16, 100, 100, 100);
  sharpen(flat, 100);
  assert.equal(flat.data[0], 100);

  // Soft vertical edge: 100 | 140.
  const edge = solid(16, 4, 100, 100, 100);
  for (let y = 0; y < 4; y++)
    for (let x = 8; x < 16; x++) {
      const i = (y * 16 + x) * 4;
      edge.data[i] = edge.data[i + 1] = edge.data[i + 2] = 140;
    }
  sharpen(edge, 100);
  const darkSide = edge.data[(7) * 4];
  const lightSide = edge.data[(8) * 4];
  assert.ok(darkSide < 100, `dark side ${darkSide}`);
  assert.ok(lightSide > 140, `light side ${lightSide}`);
});

test("alpha is never modified", () => {
  const img = solid(8, 8, 90, 120, 150);
  for (let i = 3; i < img.data.length; i += 4) img.data[i] = 77;
  processPixels(img, {
    ...DEFAULT_SETTINGS,
    autoContrast: true,
    removeCast: true,
    brightness: 20,
    contrast: 20,
    shadows: 20,
    saturation: 20,
    warmth: 20,
    tone: "sepia",
    sharpen: 50,
  });
  for (let i = 3; i < img.data.length; i += 4) assert.equal(img.data[i], 77);
});

test("crop presets keep the ratio, centre the crop and stay inside the image", () => {
  assert.deepEqual(cropRect(300, 200, "original"), { x: 0, y: 0, w: 300, h: 200 });

  const sq = cropRect(300, 200, "1:1");
  assert.deepEqual(sq, { x: 50, y: 0, w: 200, h: 200 });

  // A portrait photo stays portrait for a 3:2 crop.
  const p = cropRect(200, 300, "3:2");
  assert.ok(p.h > p.w);
  assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.w <= 200 && p.y + p.h <= 300);
  assert.ok(Math.abs(p.h / p.w - 1.5) < 0.02);
});

test("fitWithin shrinks but never enlarges", () => {
  assert.deepEqual(fitWithin(4000, 3000, 2000), { w: 2000, h: 1500 });
  assert.deepEqual(fitWithin(800, 600, 2000), { w: 800, h: 600 });
  assert.deepEqual(fitWithin(1, 5000, 100), { w: 1, h: 100 });
});
