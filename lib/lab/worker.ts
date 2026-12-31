// lib/lab/worker.ts
// Web Worker: runs the pixel pipeline off the main thread so sliders stay
// smooth on large photos. Receives raw RGBA bytes, returns raw RGBA bytes.
// No network access, no DOM.
import { processPixels, type LabSettings } from "./ops";

interface Job {
  id: number;
  buffer: ArrayBuffer;
  width: number;
  height: number;
  settings: LabSettings;
}

const ctx = self as unknown as {
  onmessage: ((e: MessageEvent<Job>) => void) | null;
  postMessage: (message: unknown, transfer: Transferable[]) => void;
};

ctx.onmessage = (e) => {
  const { id, buffer, width, height, settings } = e.data;
  const data = new Uint8ClampedArray(buffer);
  processPixels({ data, width, height }, settings);
  ctx.postMessage({ id, buffer: data.buffer, width, height }, [data.buffer]);
};
