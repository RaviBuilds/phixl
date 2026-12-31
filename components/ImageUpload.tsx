"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { useDropzone, type FileRejection } from "react-dropzone";
import { ReactCompareSlider, ReactCompareSliderImage } from "react-compare-slider";
import { createClient } from "@/utils/supabase/client";
import { restorePhoto } from "@/actions/restoreAction";
import { takeFile } from "@/lib/lab/handoff";
import { track } from "@/lib/analytics";
import { cn } from "@/utils/cn";

// Must match the limits enforced in actions/restoreAction.ts.
const MAX_BYTES = 15 * 1024 * 1024;
const EXT: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };

/** Honest progress: each label is a real stage, timed to typical durations. */
const STAGES = [
  { at: 0, label: "Uploading your photograph" },
  { at: 4, label: "Examining the damage" },
  { at: 14, label: "Repairing cracks and creases" },
  { at: 55, label: "Rebuilding faces" },
  { at: 95, label: "Restoring colour where it is missing" },
  { at: 130, label: "Finishing and saving to your gallery" },
];

type Phase = "idle" | "ready" | "working" | "done";

export default function ImageUpload() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [result, setResult] = useState<{ url: string; watermarked: boolean } | null>(null);
  const [phase, setPhase] = useState<Phase>("idle");
  const [error, setError] = useState<string | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [fromLab, setFromLab] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  const choose = useCallback((f: File) => {
    setError(null);
    setResult(null);
    if (!EXT[f.type]) {
      setError("Please choose a JPG, PNG or WebP photo.");
      return;
    }
    if (f.size > MAX_BYTES) {
      setError("That file is larger than 15 MB. Try exporting a smaller copy (the Photo Lab can do this).");
      return;
    }
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(f);
    });
    setFile(f);
    setPhase("ready");
  }, []);

  // Pick up a photo carried over from the Photo Lab (stored in this browser only).
  useEffect(() => {
    let cancelled = false;
    takeFile("restore").then((f) => {
      if (f && !cancelled) {
        setFromLab(true);
        choose(f);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [choose]);

  useEffect(() => () => {
    if (timer.current) clearInterval(timer.current);
  }, []);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    multiple: false,
    noClick: phase !== "idle",
    disabled: phase === "working",
    accept: { "image/jpeg": [".jpg", ".jpeg"], "image/png": [".png"], "image/webp": [".webp"] },
    maxSize: MAX_BYTES,
    onDrop: (accepted: File[], rejected: FileRejection[]) => {
      if (accepted[0]) choose(accepted[0]);
      else if (rejected[0]) {
        setError(
          rejected[0].errors[0]?.code === "file-too-large"
            ? "That file is larger than 15 MB."
            : "Please choose a JPG, PNG or WebP photo.",
        );
      }
    },
  });

  const reset = () => {
    if (preview) URL.revokeObjectURL(preview);
    setFile(null);
    setPreview(null);
    setResult(null);
    setError(null);
    setPhase("idle");
    setFromLab(false);
  };

  const restore = async () => {
    if (!file) return;
    setPhase("working");
    setError(null);
    setElapsed(0);
    const started = Date.now();
    timer.current = setInterval(() => setElapsed(Math.floor((Date.now() - started) / 1000)), 1000);
    track("ai_restore_started");

    try {
      const supabase = createClient();
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) throw new Error("Your session has ended. Please log in again.");

      // Never trust the original file name: random id + extension from the MIME type.
      const path = `${user.id}/${crypto.randomUUID()}.${EXT[file.type]}`;
      const { error: uploadError } = await supabase.storage
        .from("restoration_images")
        .upload(path, file, { contentType: file.type, upsert: false });
      if (uploadError) throw new Error("The upload didn't go through. Check your connection and try again.");

      const res = await restorePhoto(path);
      if (!res.success) throw new Error(res.error);

      setResult({ url: res.finalUrl, watermarked: res.watermarked });
      setPhase("done");
      track("ai_restore_succeeded");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong. Your credit was not used.");
      setPhase("ready");
    } finally {
      if (timer.current) clearInterval(timer.current);
      router.refresh(); // update the credit count in the header
    }
  };

  const download = async () => {
    if (!result) return;
    try {
      const blob = await (await fetch(result.url)).blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `${(file?.name ?? "photo").replace(/\.[^.]+$/, "")}-restored.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 10_000);
    } catch {
      window.open(result.url, "_blank", "noopener");
    }
  };

  const stage = [...STAGES].reverse().find((s) => elapsed >= s.at) ?? STAGES[0];
  const progress = Math.min(94, (elapsed / 150) * 100);

  // ---------------------------------------------------------------- idle
  if (phase === "idle") {
    return (
      <div>
        <div
          {...getRootProps()}
          className={cn(
            "flex min-h-[22rem] cursor-pointer flex-col items-center justify-center border border-dashed px-6 py-16 text-center transition-colors",
            isDragActive ? "border-oxblood bg-paper-2" : "border-graphite/40 hover:border-graphite hover:bg-paper-2/60",
          )}
        >
          <input {...getInputProps()} aria-label="Choose a photo to restore" />
          <p className="font-display text-4xl">{isDragActive ? "Let go." : "Drop the photograph here"}</p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-graphite-soft">
            or choose a file. JPG, PNG or WebP, up to 15 MB. A scan at 600 DPI or a sharp phone photo of the print works
            best.
          </p>
          <span className="mt-8 bg-graphite px-6 py-3 text-sm font-semibold text-paper">Choose a photo</span>
        </div>
        {error && <Alert>{error}</Alert>}
      </div>
    );
  }

  // ---------------------------------------------------------------- done
  if (phase === "done" && result && preview) {
    return (
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="bg-darkroom p-3 sm:p-5 lg:col-span-8">
          <ReactCompareSlider
            itemOne={<ReactCompareSliderImage src={preview} alt="Your original photograph" style={{ objectFit: "contain" }} />}
            itemTwo={<ReactCompareSliderImage src={result.url} alt="The restored photograph" style={{ objectFit: "contain" }} />}
            className="max-h-[72vh]"
          />
          <p className="mt-3 flex justify-between font-mono text-[10.5px] uppercase tracking-[0.14em] text-paper/65">
            <span>Original</span>
            <span>Drag to compare</span>
            <span>Restored</span>
          </p>
        </div>
        <aside className="lg:col-span-4">
          <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-oxblood">Finished</p>
          <h2 className="mt-3 font-display text-4xl leading-tight">Here it is.</h2>
          <p className="mt-3 text-[15.5px] leading-[1.7] text-graphite-soft">
            Compare it with your original before you rely on it: restoration is a careful reconstruction. It is saved in
            your gallery.
          </p>
          {result.watermarked && (
            <p className="mt-4 border-l-2 border-oxblood bg-oxblood/[0.05] px-4 py-3 text-sm text-graphite">
              This one used a free credit, so it carries a watermark. Restorations made with purchased credits don&rsquo;t.
            </p>
          )}
          <div className="mt-7 flex flex-col gap-3">
            <button onClick={download} className="cursor-pointer bg-oxblood px-6 py-3.5 text-sm font-semibold text-paper hover:bg-oxblood-deep">
              Download restored photo
            </button>
            <button onClick={reset} className="cursor-pointer border border-graphite px-6 py-3.5 text-sm font-semibold hover:bg-graphite hover:text-paper">
              Restore another
            </button>
          </div>
        </aside>
      </div>
    );
  }

  // ---------------------------------------------------------------- ready / working
  return (
    <div {...getRootProps()} className="grid gap-8 lg:grid-cols-12">
      <input {...getInputProps()} aria-label="Replace photo" />
      <div className="bg-darkroom p-3 sm:p-5 lg:col-span-8">
        <div className="relative mx-auto w-fit max-w-full">
          {/* eslint-disable-next-line @next/next/no-img-element -- local blob preview */}
          <img src={preview ?? ""} alt="The photograph you chose" className={cn("block max-h-[66vh] w-auto max-w-full", phase === "working" && "opacity-70")} />
          {phase === "working" && (
            <div aria-hidden className="absolute inset-x-0 bottom-0 h-1 bg-paper/15">
              <div className="h-full bg-paper transition-[width] duration-1000 ease-linear" style={{ width: `${progress}%` }} />
            </div>
          )}
        </div>
        <p className="mt-3 truncate font-mono text-[10.5px] uppercase tracking-[0.14em] text-paper/65">{file?.name}</p>
      </div>

      <aside className="lg:col-span-4">
        {phase === "working" ? (
          <div aria-live="polite">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-oxblood">In the studio · {elapsed}s</p>
            <h2 className="mt-3 font-display text-4xl leading-tight">{stage.label}…</h2>
            <p className="mt-3 text-[15.5px] leading-[1.7] text-graphite-soft">
              This usually takes one to three minutes. Please keep this tab open. If anything fails, your credit is
              returned automatically.
            </p>
            <ol className="mt-6 space-y-2 text-sm">
              {STAGES.map((s) => (
                <li key={s.label} className={cn("flex gap-3", elapsed >= s.at ? "text-graphite" : "text-graphite-faint")}>
                  <span aria-hidden className="font-mono">{elapsed >= s.at ? (s === stage ? "→" : "✓") : "·"}</span>
                  {s.label}
                </li>
              ))}
            </ol>
          </div>
        ) : (
          <div>
            <p className="font-mono text-[10.5px] uppercase tracking-[0.16em] text-graphite-faint">
              {fromLab ? "Brought over from the Photo Lab" : "Ready"}
            </p>
            <h2 className="mt-3 font-display text-4xl leading-tight">Restore this photograph?</h2>
            <p className="mt-3 text-[15.5px] leading-[1.7] text-graphite-soft">
              Uses one credit. We repair damage, rebuild faces at high fidelity and colour it if it is black and white.
              Your original is deleted when the job ends.
            </p>
            {error && <Alert>{error}</Alert>}
            <div className="mt-7 flex flex-col gap-3">
              <button onClick={restore} className="cursor-pointer bg-graphite px-6 py-3.5 text-sm font-semibold text-paper hover:bg-oxblood">
                Restore with AI
              </button>
              <button onClick={open} className="cursor-pointer border border-graphite/40 px-6 py-3 text-sm font-semibold hover:border-graphite">
                Choose a different photo
              </button>
              <button onClick={reset} className="cursor-pointer text-sm text-graphite-soft underline-offset-4 hover:underline">
                Cancel
              </button>
            </div>
          </div>
        )}
      </aside>
    </div>
  );
}

function Alert({ children }: { children: React.ReactNode }) {
  return (
    <p role="alert" className="mt-5 border-l-2 border-oxblood bg-oxblood/[0.06] px-4 py-3 text-sm text-oxblood-deep">
      {children}
    </p>
  );
}
