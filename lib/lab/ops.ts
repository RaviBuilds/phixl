// lib/lab/ops.ts
// ----------------------------------------------------------------------------
// Photo Lab pixel operations.
//
// PRIVACY CONTRACT: this module (and everything under lib/lab and
// components/lab) never touches the network. Photos stay on the visitor's
// device. tests/lab-no-network.test.ts fails the build if a network API
// appears in these folders.
//
// Everything here is a pure function over RGBA bytes (the layout of
// ImageData.data), so it runs unchanged in a Web Worker, on the main thread,
// and in Node for tests.
// ----------------------------------------------------------------------------

export interface Pixels {
  data: Uint8ClampedArray;
  width: number;
  height: number;
}

export type ToneMode = "none" | "bw" | "sepia" | "cool";

export interface LabSettings {
  /** Stretch tonal range so faded scans use the full black-to-white span. */
  autoContrast: boolean;
  /** Stretch each colour channel separately: removes yellow/green casts. */
  removeCast: boolean;
  brightness: number; // -100..100
  contrast: number; // -100..100
  shadows: number; // 0..100 (lift dark areas)
  saturation: number; // -100..100
  warmth: number; // -100..100 (negative = cooler)
  tone: ToneMode;
  sharpen: number; // 0..100
}

export const DEFAULT_SETTINGS: LabSettings = {
  autoContrast: false,
  removeCast: false,
  brightness: 0,
  contrast: 0,
  shadows: 0,
  saturation: 0,
  warmth: 0,
  tone: "none",
  sharpen: 0,
};

export function isNeutral(s: LabSettings): boolean {
  return (
    !s.autoContrast &&
    !s.removeCast &&
    s.brightness === 0 &&
    s.contrast === 0 &&
    s.shadows === 0 &&
    s.saturation === 0 &&
    s.warmth === 0 &&
    s.tone === "none" &&
    s.sharpen === 0
  );
}

const clamp255 = (v: number): number => (v < 0 ? 0 : v > 255 ? 255 : v);

// --- Levels -----------------------------------------------------------------

/** Find the black/white points that clip `clip` (fraction) of pixels per tail. */
function findPoints(hist: Uint32Array, total: number, clip: number): [number, number] {
  const cut = total * clip;
  let acc = 0;
  let lo = 0;
  for (let i = 0; i < 256; i++) {
    acc += hist[i];
    if (acc > cut) {
      lo = i;
      break;
    }
  }
  acc = 0;
  let hi = 255;
  for (let i = 255; i >= 0; i--) {
    acc += hist[i];
    if (acc > cut) {
      hi = i;
      break;
    }
  }
  return [lo, hi];
}

function stretchLut(lo: number, hi: number): Uint8ClampedArray {
  const lut = new Uint8ClampedArray(256);
  // A nearly flat image has nothing meaningful to stretch.
  if (hi - lo < 16) {
    for (let i = 0; i < 256; i++) lut[i] = i;
    return lut;
  }
  const scale = 255 / (hi - lo);
  for (let i = 0; i < 256; i++) lut[i] = clamp255(Math.round((i - lo) * scale));
  return lut;
}

export function autoLevels(
  img: Pixels,
  { perChannel, clip = 0.005 }: { perChannel: boolean; clip?: number },
): void {
  const { data } = img;
  const total = img.width * img.height;
  if (total === 0) return;

  if (perChannel) {
    const hist = [new Uint32Array(256), new Uint32Array(256), new Uint32Array(256)];
    for (let i = 0; i < data.length; i += 4) {
      hist[0][data[i]]++;
      hist[1][data[i + 1]]++;
      hist[2][data[i + 2]]++;
    }
    const luts = hist.map((h) => {
      const [lo, hi] = findPoints(h, total, clip);
      return stretchLut(lo, hi);
    });
    for (let i = 0; i < data.length; i += 4) {
      data[i] = luts[0][data[i]];
      data[i + 1] = luts[1][data[i + 1]];
      data[i + 2] = luts[2][data[i + 2]];
    }
    return;
  }

  // Shared mapping from luminance: contrast improves, colour balance is kept.
  const lum = new Uint32Array(256);
  for (let i = 0; i < data.length; i += 4) {
    lum[Math.round(0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2])]++;
  }
  const [lo, hi] = findPoints(lum, total, clip);
  const lut = stretchLut(lo, hi);
  for (let i = 0; i < data.length; i += 4) {
    data[i] = lut[data[i]];
    data[i + 1] = lut[data[i + 1]];
    data[i + 2] = lut[data[i + 2]];
  }
}

// --- Tone curve, colour ------------------------------------------------------

export function adjustTone(
  img: Pixels,
  s: Pick<LabSettings, "brightness" | "contrast" | "shadows" | "saturation" | "warmth">,
): void {
  const { brightness, contrast, shadows, saturation, warmth } = s;
  if (!brightness && !contrast && !shadows && !saturation && !warmth) return;

  // Brightness / contrast / shadow lift all act per channel value, so bake
  // them into one 256-entry table instead of doing maths per pixel.
  const lut = new Uint8ClampedArray(256);
  const cFactor = 1 + contrast / 100;
  const gamma = 1 / (1 + shadows / 60); // <1 brightens shadows more than highlights
  for (let i = 0; i < 256; i++) {
    let v = shadows ? 255 * Math.pow(i / 255, gamma) : i;
    v = (v - 128) * cFactor + 128;
    v += brightness * 1.4;
    lut[i] = clamp255(Math.round(v));
  }

  const sat = 1 + saturation / 100;
  const warm = warmth * 0.35;
  const { data } = img;
  for (let i = 0; i < data.length; i += 4) {
    let r = lut[data[i]];
    let g = lut[data[i + 1]];
    let b = lut[data[i + 2]];

    if (saturation) {
      const gray = 0.299 * r + 0.587 * g + 0.114 * b;
      r = gray + (r - gray) * sat;
      g = gray + (g - gray) * sat;
      b = gray + (b - gray) * sat;
    }
    if (warmth) {
      r += warm;
      b -= warm;
    }
    data[i] = clamp255(r);
    data[i + 1] = clamp255(g);
    data[i + 2] = clamp255(b);
  }
}

export function applyTone(img: Pixels, mode: ToneMode): void {
  if (mode === "none") return;
  const { data } = img;
  for (let i = 0; i < data.length; i += 4) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const y = 0.299 * r + 0.587 * g + 0.114 * b;
    if (mode === "bw") {
      data[i] = data[i + 1] = data[i + 2] = clamp255(y);
    } else if (mode === "sepia") {
      data[i] = clamp255(0.393 * r + 0.769 * g + 0.189 * b);
      data[i + 1] = clamp255(0.349 * r + 0.686 * g + 0.168 * b);
      data[i + 2] = clamp255(0.272 * r + 0.534 * g + 0.131 * b);
    } else if (mode === "cool") {
      // Monochrome with a blue-grey tint (a cyanotype-like print).
      data[i] = clamp255(y * 0.82);
      data[i + 1] = clamp255(y * 0.96);
      data[i + 2] = clamp255(y * 1.08 + 6);
    }
  }
}

// --- Sharpen ----------------------------------------------------------------

/** Separable box blur on RGB (alpha untouched). Edge pixels clamp. */
function boxBlur(src: Uint8ClampedArray, w: number, h: number, radius: number): Float32Array {
  const tmp = new Float32Array(src.length);
  const out = new Float32Array(src.length);
  const size = radius * 2 + 1;

  // horizontal
  for (let y = 0; y < h; y++) {
    const row = y * w * 4;
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const x = Math.min(w - 1, Math.max(0, k));
        sum += src[row + x * 4 + c];
      }
      for (let x = 0; x < w; x++) {
        tmp[row + x * 4 + c] = sum / size;
        const add = Math.min(w - 1, x + radius + 1);
        const sub = Math.max(0, x - radius);
        sum += src[row + add * 4 + c] - src[row + sub * 4 + c];
      }
    }
  }
  // vertical
  for (let x = 0; x < w; x++) {
    for (let c = 0; c < 3; c++) {
      let sum = 0;
      for (let k = -radius; k <= radius; k++) {
        const y = Math.min(h - 1, Math.max(0, k));
        sum += tmp[(y * w + x) * 4 + c];
      }
      for (let y = 0; y < h; y++) {
        out[(y * w + x) * 4 + c] = sum / size;
        const add = Math.min(h - 1, y + radius + 1);
        const sub = Math.max(0, y - radius);
        sum += tmp[(add * w + x) * 4 + c] - tmp[(sub * w + x) * 4 + c];
      }
    }
  }
  return out;
}

/** Unsharp mask. `amount` 0..100. Radius grows a little with image size. */
export function sharpen(img: Pixels, amount: number): void {
  if (amount <= 0) return;
  const { data, width, height } = img;
  const radius = Math.max(1, Math.min(3, Math.round(Math.max(width, height) / 1400)));
  const blurred = boxBlur(data, width, height, radius);
  const k = (amount / 100) * 1.8;
  const threshold = 2; // ignore tiny differences so grain is not amplified much
  for (let i = 0; i < data.length; i += 4) {
    for (let c = 0; c < 3; c++) {
      const diff = data[i + c] - blurred[i + c];
      if (Math.abs(diff) > threshold) data[i + c] = clamp255(data[i + c] + diff * k);
    }
  }
}

// --- Pipeline ---------------------------------------------------------------

/** Runs every enabled step in a fixed order. Mutates `img`. */
export function processPixels(img: Pixels, s: LabSettings): Pixels {
  if (isNeutral(s)) return img;
  if (s.autoContrast || s.removeCast) {
    autoLevels(img, { perChannel: s.removeCast });
  }
  adjustTone(img, s);
  applyTone(img, s.tone);
  sharpen(img, s.sharpen);
  return img;
}

// --- Geometry helpers (pure arithmetic; the canvas work lives in the UI) ----

export type CropPreset = "original" | "1:1" | "4:5" | "3:2" | "16:9";

export function cropRect(
  width: number,
  height: number,
  preset: CropPreset,
): { x: number; y: number; w: number; h: number } {
  if (preset === "original") return { x: 0, y: 0, w: width, h: height };
  const [a, b] = preset.split(":").map(Number);
  // Orient the ratio to match the image so a portrait photo stays portrait.
  const ratio = width >= height ? Math.max(a, b) / Math.min(a, b) : Math.min(a, b) / Math.max(a, b);
  let w = width;
  let h = Math.round(w / ratio);
  if (h > height) {
    h = height;
    w = Math.round(h * ratio);
  }
  return { x: Math.floor((width - w) / 2), y: Math.floor((height - h) / 2), w, h };
}

/** Scale (w, h) down so the long edge is at most `maxEdge`. Never upscales. */
export function fitWithin(w: number, h: number, maxEdge: number): { w: number; h: number } {
  const long = Math.max(w, h);
  if (long <= maxEdge) return { w, h };
  const k = maxEdge / long;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}
