"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useDropzone } from "react-dropzone";
import { LabEngine } from "@/lib/lab/engine";
import {
  DEFAULT_SETTINGS,
  isNeutral,
  type CropPreset,
  type LabSettings,
  type ToneMode,
} from "@/lib/lab/ops";
import {
  MAX_INPUT_BYTES,
  MAX_INPUT_PIXELS,
  canvasToBlob,
  decodeImage,
  deviceMaxEdge,
  downloadName,
  formatBytes,
  renderBase,
  type Decoded,
  type ExportFormat,
  type Rotation,
} from "@/lib/lab/image";
import { stashFile, takeFile } from "@/lib/lab/handoff";
import { track } from "@/lib/analytics";
import { cn } from "@/utils/cn";

const PREVIEW_EDGE = 1400;

const TONES: { id: ToneMode; label: string }[] = [
  { id: "none", label: "Colour" },
  { id: "bw", label: "Black & white" },
  { id: "sepia", label: "Sepia" },
  { id: "cool", label: "Cool" },
];

const CROPS: { id: CropPreset; label: string }[] = [
  { id: "original", label: "Original" },
  { id: "1:1", label: "1:1" },
  { id: "4:5", label: "4:5" },
  { id: "3:2", label: "3:2" },
  { id: "16:9", label: "16:9" },
];

const SLIDERS: {
  key: keyof Pick<LabSettings, "brightness" | "contrast" | "shadows" | "saturation" | "warmth" | "sharpen">;
  label: string;
  min: number;
  max: number;
}[] = [
  { key: "brightness", label: "Brightness", min: -100, max: 100 },
  { key: "contrast", label: "Contrast", min: -100, max: 100 },
  { key: "shadows", label: "Lift shadows", min: 0, max: 100 },
  { key: "saturation", label: "Colour strength", min: -100, max: 100 },
  { key: "warmth", label: "Warmth", min: -100, max: 100 },
  { key: "sharpen", label: "Sharpen", min: 0, max: 100 },
];

export default function LabApp(): React.ReactElement {
  const [file, setFile] = useState<File | null>(null);
  const [decoded, setDecoded] = useState<Decoded | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [settings, setSettings] = useState<LabSettings>(DEFAULT_SETTINGS);
  const [rotation, setRotation] = useState<Rotation>(0);
  const [crop, setCrop] = useState<CropPreset>("original");
  const [split, setSplit] = useState(50);
  const [busy, setBusy] = useState(false);

  const [format, setFormat] = useState<ExportFormat>("jpeg");
  const [quality, setQuality] = useState(92);
  const [maxEdge, setMaxEdge] = useState<number>(0); // 0 = as large as the device allows
  const [exporting, setExporting] = useState(false);
  const [exportInfo, setExportInfo] = useState<string | null>(null);

  const beforeRef = useRef<HTMLCanvasElement>(null);
  const afterRef = useRef<HTMLCanvasElement>(null);
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<LabEngine | null>(null);
  const seqRef = useRef(0);
  const stageRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const adjustedOnce = useRef(false);

  // One worker for the life of the page.
  useEffect(() => {
    engineRef.current = new LabEngine();
    track("lab_opened");
    return () => {
      engineRef.current?.dispose();
      engineRef.current = null;
    };
  }, []);

  const loadFile = useCallback(async (f: File) => {
    setError(null);
    setExportInfo(null);
    if (!f.type.startsWith("image/")) {
      setError("That file isn't a picture. Choose a JPG, PNG or WebP photo.");
      return;
    }
    if (f.size > MAX_INPUT_BYTES) {
      setError(`That file is ${formatBytes(f.size)}. Photos up to ${formatBytes(MAX_INPUT_BYTES)} work here.`);
      return;
    }
    try {
      const d = await decodeImage(f);
      if (d.width * d.height > MAX_INPUT_PIXELS) {
        d.close();
        setError("That photo is too large for your browser to edit safely. Try a smaller scan.");
        return;
      }
      setDecoded((old) => {
        old?.close();
        return d;
      });
      setFile(f);
      setSettings(DEFAULT_SETTINGS);
      setRotation(0);
      setCrop("original");
      setSplit(50);
      adjustedOnce.current = false;
      track("lab_photo_loaded");
    } catch {
      setError(
        "Your browser couldn't open that file. If it's an iPhone HEIC photo, share it as JPG first, or try another browser.",
      );
    }
  }, []);

  // Pick up a photo dropped on the homepage.
  useEffect(() => {
    let cancelled = false;
    takeFile("lab").then((f) => {
      if (f && !cancelled) loadFile(f);
    });
    return () => {
      cancelled = true;
    };
  }, [loadFile]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop: (accepted) => {
      if (accepted[0]) loadFile(accepted[0]);
    },
    multiple: false,
    noClick: Boolean(decoded),
    noKeyboard: Boolean(decoded),
  });

  // Re-render the base (rotate + crop + preview size) when geometry changes.
  useEffect(() => {
    if (!decoded) return;
    const base = renderBase(decoded, rotation, crop, PREVIEW_EDGE);
    baseRef.current = base;
    const before = beforeRef.current;
    if (before) {
      before.width = base.width;
      before.height = base.height;
      before.getContext("2d")!.drawImage(base, 0, 0);
    }
  }, [decoded, rotation, crop]);

  // Re-process the preview whenever anything changes (latest request wins).
  useEffect(() => {
    if (!decoded) return;
    const timer = window.setTimeout(async () => {
      const base = baseRef.current;
      const after = afterRef.current;
      const engine = engineRef.current;
      if (!base || !after || !engine) return;

      const mine = ++seqRef.current;
      const ctx = base.getContext("2d")!;
      const img = ctx.getImageData(0, 0, base.width, base.height);
      setBusy(true);
      const out = await engine.process(
        { data: img.data, width: img.width, height: img.height },
        settings,
      );
      if (mine !== seqRef.current) return; // a newer request superseded this one
      after.width = out.width;
      after.height = out.height;
      after
        .getContext("2d")!
        .putImageData(new ImageData(new Uint8ClampedArray(out.data), out.width, out.height), 0, 0);
      setBusy(false);
    }, 40);
    return () => window.clearTimeout(timer);
  }, [decoded, rotation, crop, settings]);

  const update = (patch: Partial<LabSettings>) => {
    setSettings((s) => ({ ...s, ...patch }));
    if (!adjustedOnce.current) {
      adjustedOnce.current = true;
      track("lab_adjusted");
    }
  };

  const autoFix = () => update({ autoContrast: true, removeCast: true });
  const reset = () => {
    setSettings(DEFAULT_SETTINGS);
    setRotation(0);
    setCrop("original");
  };

  // --- compare handle -------------------------------------------------------
  const moveSplit = (clientX: number) => {
    const rect = stageRef.current?.getBoundingClientRect();
    if (!rect) return;
    setSplit(Math.max(0, Math.min(100, ((clientX - rect.left) / rect.width) * 100)));
  };

  // --- export ---------------------------------------------------------------
  const limit = useMemo(() => (typeof window === "undefined" ? 4096 : deviceMaxEdge()), []);
  const exportEdge = maxEdge > 0 ? Math.min(maxEdge, limit) : limit;

  const download = async () => {
    if (!decoded || !file || !engineRef.current) return;
    setExporting(true);
    setExportInfo(null);
    try {
      const canvas = renderBase(decoded, rotation, crop, exportEdge);
      const img = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height);
      const out = await engineRef.current.process(
        { data: img.data, width: img.width, height: img.height },
        settings,
      );

      // JPEG has no transparency: flatten onto white so PNG sources don't go black.
      const target = document.createElement("canvas");
      target.width = out.width;
      target.height = out.height;
      const tctx = target.getContext("2d")!;
      if (format === "jpeg") {
        tctx.fillStyle = "#ffffff";
        tctx.fillRect(0, 0, out.width, out.height);
      }
      const tmp = document.createElement("canvas");
      tmp.width = out.width;
      tmp.height = out.height;
      tmp.getContext("2d")!.putImageData(new ImageData(new Uint8ClampedArray(out.data), out.width, out.height), 0, 0);
      tctx.drawImage(tmp, 0, 0);

      const blob = await canvasToBlob(target, format, quality / 100);
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = downloadName(file.name, format);
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10_000);

      setExportInfo(`${out.width} × ${out.height} px · ${formatBytes(blob.size)}`);
      track("lab_downloaded", { format });
    } catch {
      setExportInfo("The export failed. Try a smaller size.");
    } finally {
      setExporting(false);
    }
  };

  const sendToAi = async () => {
    if (file) await stashFile("restore", file);
    track("lab_signup_clicked");
  };

  // ==========================================================================
  // Empty state
  // ==========================================================================
  if (!decoded) {
    return (
      <div>
        <div
          {...getRootProps()}
          className={cn(
            "flex min-h-[22rem] cursor-pointer flex-col items-center justify-center border border-dashed px-6 py-16 text-center transition-colors",
            isDragActive
              ? "border-oxblood bg-paper-2"
              : "border-graphite/40 bg-paper-2/60 hover:border-graphite hover:bg-paper-2",
          )}
        >
          <input {...getInputProps()} aria-label="Choose a photo" />
          <p className="font-display text-3xl text-graphite sm:text-4xl">
            {isDragActive ? "Release to open" : "Drop a photograph here"}
          </p>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-graphite-soft">
            or choose a file. JPG, PNG or WebP. It opens on this device. Nothing is uploaded.
          </p>
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              open();
            }}
            className="mt-8 cursor-pointer bg-graphite px-6 py-3 text-sm font-semibold text-paper transition-colors hover:bg-oxblood"
          >
            Choose a photo
          </button>
        </div>
        {error && (
          <p role="alert" className="mt-4 border-l-2 border-oxblood bg-paper-2 px-4 py-3 text-sm text-graphite">
            {error}
          </p>
        )}
      </div>
    );
  }

  // ==========================================================================
  // Workspace
  // ==========================================================================
  const neutral = isNeutral(settings) && rotation === 0 && crop === "original";

  return (
    <div {...getRootProps({ onClick: undefined })} className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_21rem]">
      <input {...getInputProps()} aria-label="Replace photo" />

      {/* Stage */}
      <div className="self-start bg-darkroom p-3 sm:p-5 lg:sticky lg:top-[84px]">
        <div
          ref={stageRef}
          className="relative mx-auto w-fit max-w-full select-none"
          onPointerMove={(e) => draggingRef.current && moveSplit(e.clientX)}
          onPointerUp={() => (draggingRef.current = false)}
          onPointerLeave={() => (draggingRef.current = false)}
        >
          <canvas ref={beforeRef} className="block h-auto max-h-[72vh] w-auto max-w-full" aria-label="Original photo" />
          <canvas
            ref={afterRef}
            aria-label="Adjusted photo"
            className="absolute inset-0 block h-full w-full"
            style={{ clipPath: `inset(0 0 0 ${split}%)` }}
          />

          {/* divider */}
          <div className="pointer-events-none absolute inset-y-0 w-px bg-paper/90" style={{ left: `${split}%` }} />
          <button
            type="button"
            aria-label="Drag to compare original and adjusted"
            onPointerDown={(e) => {
              draggingRef.current = true;
              (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
              moveSplit(e.clientX);
            }}
            onKeyDown={(e) => {
              if (e.key === "ArrowLeft") setSplit((s) => Math.max(0, s - 4));
              if (e.key === "ArrowRight") setSplit((s) => Math.min(100, s + 4));
            }}
            className="absolute top-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 cursor-ew-resize touch-none items-center justify-center rounded-full border border-graphite/30 bg-paper text-graphite shadow-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-paper"
            style={{ left: `${split}%` }}
          >
            <span aria-hidden className="font-mono text-xs">‹ ›</span>
          </button>

          <span className="pointer-events-none absolute left-2 top-2 bg-darkroom/80 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-paper">
            Original
          </span>
          <span className="pointer-events-none absolute right-2 top-2 bg-darkroom/80 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-paper">
            Adjusted
          </span>
        </div>

        <div className="mt-3 flex items-center justify-between font-mono text-[11px] uppercase tracking-[0.12em] text-paper/70">
          <span className="truncate pr-4">
            {file?.name} · {decoded.width}×{decoded.height}
          </span>
          <span aria-live="polite">{busy ? "Working…" : "On this device"}</span>
        </div>
      </div>

      {/* Controls */}
      <aside className="flex flex-col gap-7 border border-rule bg-paper p-5 text-graphite">
        <Group title="Quick fix">
          <button
            onClick={autoFix}
            className="w-full cursor-pointer bg-graphite px-4 py-2.5 text-sm font-semibold text-paper transition-colors hover:bg-oxblood"
          >
            Auto-fix faded scan
          </button>
          <p className="text-xs leading-relaxed text-graphite-soft">
            Restores the full range of light and dark and removes yellow or green casts.
          </p>
          <div className="flex gap-4 text-sm">
            <Check label="Stretch contrast" checked={settings.autoContrast} onChange={(v) => update({ autoContrast: v })} />
            <Check label="Fix colour cast" checked={settings.removeCast} onChange={(v) => update({ removeCast: v })} />
          </div>
        </Group>

        <Group title="Light & colour">
          {SLIDERS.filter((s) => s.key !== "sharpen").map((s) => (
            <Slider key={s.key} label={s.label} min={s.min} max={s.max} value={settings[s.key]} onChange={(v) => update({ [s.key]: v })} />
          ))}
        </Group>

        <Group title="Finish">
          <Segmented
            value={settings.tone}
            options={TONES}
            onChange={(v) => update({ tone: v })}
            label="Tone"
          />
          <Slider
            label="Sharpen"
            min={0}
            max={100}
            value={settings.sharpen}
            onChange={(v) => update({ sharpen: v })}
          />
        </Group>

        <Group title="Frame">
          <Segmented value={crop} options={CROPS} onChange={setCrop} label="Crop" />
          <div className="flex gap-2">
            <SmallButton onClick={() => setRotation(((rotation + 270) % 360) as Rotation)}>Rotate left</SmallButton>
            <SmallButton onClick={() => setRotation(((rotation + 90) % 360) as Rotation)}>Rotate right</SmallButton>
          </div>
        </Group>

        <Group title="Save">
          <div className="grid grid-cols-3 gap-2 text-sm">
            {(["jpeg", "png", "webp"] as ExportFormat[]).map((f) => (
              <button
                key={f}
                onClick={() => setFormat(f)}
                aria-pressed={format === f}
                className={cn(
                  "cursor-pointer border px-2 py-2 font-medium uppercase tracking-wide transition-colors",
                  format === f ? "border-graphite bg-graphite text-paper" : "border-rule hover:border-graphite",
                )}
              >
                {f === "jpeg" ? "JPG" : f}
              </button>
            ))}
          </div>
          {format !== "png" && (
            <Slider label="Quality" min={50} max={100} value={quality} onChange={setQuality} />
          )}
          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-graphite-soft">Longest side</span>
            <select
              value={maxEdge}
              onChange={(e) => setMaxEdge(Number(e.target.value))}
              className="border border-rule bg-paper px-2 py-1.5 text-sm"
            >
              <option value={0}>Full size (up to {limit}px)</option>
              <option value={3000}>3000 px</option>
              <option value={2000}>2000 px</option>
              <option value={1200}>1200 px</option>
              <option value={800}>800 px</option>
            </select>
          </label>
          <button
            onClick={download}
            disabled={exporting}
            className="w-full cursor-pointer bg-oxblood px-4 py-3 text-sm font-semibold text-paper transition-colors hover:bg-oxblood-deep disabled:opacity-60"
          >
            {exporting ? "Preparing…" : "Download photo"}
          </button>
          {exportInfo && <p className="font-mono text-xs text-graphite-soft">{exportInfo}</p>}
          <div className="flex gap-2">
            <SmallButton onClick={reset} disabled={neutral}>Reset</SmallButton>
            <SmallButton onClick={open}>Another photo</SmallButton>
          </div>
        </Group>

        <div className="border-t border-rule pt-5">
          <p className="font-display text-xl leading-snug">Cracks, tears or missing detail?</p>
          <p className="mt-2 text-xs leading-relaxed text-graphite-soft">
            These tools adjust what is already in the picture. To repair damage and rebuild faces, use AI
            restoration. New accounts get 3 free restorations (watermarked).
          </p>
          <Link
            href="/register?from=lab"
            onClick={sendToAi}
            className="mt-3 block border border-graphite px-4 py-2.5 text-center text-sm font-semibold transition-colors hover:bg-graphite hover:text-paper"
          >
            Restore this photo with AI
          </Link>
        </div>
      </aside>
      {error && (
        <p role="alert" className="lg:col-span-2 border-l-2 border-oxblood bg-paper-2 px-4 py-3 text-sm">
          {error}
        </p>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Small controls
// ---------------------------------------------------------------------------

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="flex flex-col gap-3">
      <h3 className="border-b border-rule pb-2 font-mono text-[11px] uppercase tracking-[0.16em] text-graphite-faint">
        {title}
      </h3>
      {children}
    </section>
  );
}

function Slider({
  label,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-sm">
        <span>{label}</span>
        <span className="font-mono text-xs text-graphite-faint">{value}</span>
      </span>
      <input
        type="range"
        min={min}
        max={max}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        onDoubleClick={() => onChange(min < 0 ? 0 : min)}
        className="mt-1 h-1.5 w-full cursor-pointer accent-oxblood"
      />
    </label>
  );
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2">
      <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} className="accent-oxblood" />
      <span>{label}</span>
    </label>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: { id: T; label: string }[];
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          onClick={() => onChange(o.id)}
          aria-pressed={value === o.id}
          className={cn(
            "cursor-pointer border px-2.5 py-1.5 text-xs font-medium transition-colors",
            value === o.id ? "border-graphite bg-graphite text-paper" : "border-rule hover:border-graphite",
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

function SmallButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex-1 cursor-pointer border border-rule px-3 py-2 text-xs font-medium transition-colors hover:border-graphite disabled:cursor-default disabled:opacity-40"
    >
      {children}
    </button>
  );
}
