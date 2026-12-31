"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useDropzone } from "react-dropzone";
import { stashFile } from "@/lib/lab/handoff";
import { cn } from "@/utils/cn";

/**
 * The homepage's one action. A dropped photo is parked in this browser's own
 * storage and opened in the Photo Lab: nothing is sent anywhere.
 */
export default function HeroDrop() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    multiple: false,
    noClick: true,
    accept: { "image/*": [] },
    onDrop: async (files) => {
      const f = files[0];
      if (!f) return;
      setBusy(true);
      await stashFile("lab", f);
      router.push("/photo-lab");
    },
  });

  return (
    <div
      {...getRootProps()}
      className={cn(
        "flex flex-col items-start justify-between gap-5 border border-dashed p-5 transition-colors sm:flex-row sm:items-center sm:gap-6 sm:p-6",
        isDragActive ? "border-oxblood bg-paper-2" : "border-graphite/35 bg-paper/60",
      )}
    >
      <input {...getInputProps()} aria-label="Choose a photo to open in the Photo Lab" />
      <span aria-hidden className="hidden h-12 w-10 shrink-0 rotate-[-6deg] border border-graphite/30 bg-[#fbf8f1] shadow-[0_8px_14px_-8px_rgb(29_26_21/.5)] sm:block" />
      <div className="flex-1">
        <p className="font-display text-2xl leading-tight">
          {isDragActive ? "Release to open it" : "Drop a photograph here"}
        </p>
        <p className="mt-1 font-mono text-[11px] uppercase tracking-[0.12em] text-graphite-faint">
          On your device · never uploaded
        </p>
      </div>
      <button
        type="button"
        onClick={open}
        disabled={busy}
        className="shrink-0 cursor-pointer bg-graphite px-6 py-3 text-sm font-semibold text-paper transition-colors hover:bg-oxblood disabled:opacity-60"
      >
        {busy ? "Opening…" : "Choose a photo"}
      </button>
    </div>
  );
}
