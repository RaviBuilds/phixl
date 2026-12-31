// lib/lab/engine.ts
// Client-only glue: runs lib/lab/ops in a Web Worker (falls back to the main
// thread if workers are unavailable). Never imports anything that touches the
// network.
import { processPixels, type LabSettings, type Pixels } from "./ops";

export class LabEngine {
  private worker: Worker | null = null;
  private seq = 0;
  private waiting = new Map<number, (p: Pixels) => void>();

  constructor() {
    try {
      this.worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
      this.worker.onmessage = (e: MessageEvent<{ id: number; buffer: ArrayBuffer; width: number; height: number }>) => {
        const { id, buffer, width, height } = e.data;
        const resolve = this.waiting.get(id);
        if (resolve) {
          this.waiting.delete(id);
          resolve({ data: new Uint8ClampedArray(buffer), width, height });
        }
      };
      this.worker.onerror = () => {
        // Fall back to the main thread for anything still waiting.
        this.worker = null;
      };
    } catch {
      this.worker = null;
    }
  }

  /** Takes ownership of `pixels.data` (it is transferred to the worker). */
  process(pixels: Pixels, settings: LabSettings): Promise<Pixels> {
    if (!this.worker) {
      return Promise.resolve(processPixels(pixels, settings));
    }
    const id = ++this.seq;
    return new Promise((resolve) => {
      this.waiting.set(id, resolve);
      const buffer = pixels.data.buffer as ArrayBuffer;
      this.worker!.postMessage(
        { id, buffer, width: pixels.width, height: pixels.height, settings },
        [buffer],
      );
    });
  }

  dispose(): void {
    this.worker?.terminate();
    this.worker = null;
    this.waiting.clear();
  }
}
