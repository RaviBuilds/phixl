"use client";

import { useEffect, useState, useTransition } from "react";
import Image from "next/image";
import { deleteImageAction } from "@/actions/deleteImageAction";

interface GalleryCardProps {
  url: string;
  id: string;
  index: number;
  date: string;
}

export default function GalleryCard({ url, id, index, date }: GalleryCardProps) {
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [failed, setFailed] = useState(false);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const remove = () =>
    startTransition(async () => {
      const res = await deleteImageAction({ id });
      if (!res.success) {
        setFailed(true);
        setConfirming(false);
      }
    });

  const download = async () => {
    try {
      const blob = await (await fetch(url)).blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = `phixl-restoration-${index}.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href), 10_000);
    } catch {
      window.open(url, "_blank", "noopener");
    }
  };

  return (
    <figure className={isPending ? "opacity-40" : undefined}>
      <button type="button" onClick={() => setOpen(true)} className="print-frame block w-full cursor-zoom-in text-left">
        <span className="relative block aspect-square overflow-hidden bg-paper-3">
          <Image src={url} alt={`Restored photograph ${index}`} fill sizes="(max-width: 768px) 45vw, 280px" className="object-cover" />
        </span>
      </button>
      <figcaption className="mt-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-oxblood">
            No. {String(index).padStart(3, "0")}
          </span>
          <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-graphite-faint">{date}</span>
        </div>
        <div className="mt-2 flex gap-4 text-sm">
          <button type="button" onClick={download} className="cursor-pointer underline-offset-4 hover:text-oxblood hover:underline">
            Download
          </button>
          {confirming ? (
            <>
              <button type="button" onClick={remove} disabled={isPending} className="cursor-pointer text-oxblood underline underline-offset-4">
                {isPending ? "Deleting…" : "Yes, delete"}
              </button>
              <button type="button" onClick={() => setConfirming(false)} className="cursor-pointer text-graphite-soft">
                Cancel
              </button>
            </>
          ) : (
            <button type="button" onClick={() => setConfirming(true)} className="cursor-pointer text-graphite-soft underline-offset-4 hover:text-oxblood hover:underline">
              Delete
            </button>
          )}
        </div>
        {failed && <p className="mt-1 text-xs text-oxblood">Couldn&rsquo;t delete. Try again.</p>}
      </figcaption>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`Restored photograph ${index}`}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-50 flex cursor-zoom-out items-center justify-center bg-darkroom/95 p-4 sm:p-10"
        >
          <div className="relative h-full w-full">
            <Image src={url} alt={`Restored photograph ${index}, full size`} fill sizes="100vw" className="object-contain" />
          </div>
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="absolute right-4 top-4 cursor-pointer border border-paper/30 px-3 py-2 font-mono text-xs uppercase tracking-[0.14em] text-paper"
          >
            Close
          </button>
        </div>
      )}
    </figure>
  );
}
