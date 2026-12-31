"use client";

import { useState } from "react";
import Image, { type StaticImageData } from "next/image";
import { cn } from "@/utils/cn";

export interface SpecimenNote {
  /** Marker position on the photograph, as fractions of width/height. */
  x: number;
  y: number;
  title: string;
  body: string;
  /** Which part of Phixl deals with it. */
  fix: string;
}

/**
 * An annotated scan: numbered markers on the print, matching notes beside it.
 * Hovering or focusing either one highlights its partner.
 */
export default function Specimen({
  image,
  alt,
  notes,
}: {
  image: StaticImageData;
  alt: string;
  notes: SpecimenNote[];
}) {
  const [active, setActive] = useState<number | null>(null);

  return (
    <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
      <figure className="lg:col-span-5">
        <div className="print-frame rotate-[-1.2deg]">
          <div className="relative">
            <Image src={image} alt={alt} sizes="(max-width: 1024px) 90vw, 460px" className="block h-auto w-full" />
            {notes.map((n, i) => (
              <button
                key={n.title}
                type="button"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`Note ${i + 1}: ${n.title}`}
                className={cn(
                  "absolute flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full border font-mono text-[11px] transition-all duration-200",
                  active === i
                    ? "scale-110 border-oxblood bg-oxblood text-paper"
                    : "border-paper bg-graphite/80 text-paper",
                )}
                style={{ left: `${n.x * 100}%`, top: `${n.y * 100}%` }}
              >
                {i + 1}
                <span
                  aria-hidden
                  className={cn(
                    "absolute inset-[-7px] rounded-full border border-paper/80 transition-opacity",
                    active === i ? "opacity-100" : "opacity-0",
                  )}
                />
              </button>
            ))}
          </div>
        </div>
        <figcaption className="mt-5 font-mono text-[10px] uppercase tracking-[0.14em] text-graphite-faint">
          Plate 02 · studio portrait, scanned as received
        </figcaption>
      </figure>

      <ol className="lg:col-span-7 lg:pt-2">
        {notes.map((n, i) => (
          <li
            key={n.title}
            onMouseEnter={() => setActive(i)}
            onMouseLeave={() => setActive(null)}
            className={cn(
              "grid grid-cols-[2.75rem_1fr] gap-x-4 border-t py-6 transition-colors duration-200 last:border-b",
              active === i ? "border-oxblood" : "border-graphite/25",
            )}
          >
            <span
              className={cn(
                "font-display text-4xl leading-none transition-colors",
                active === i ? "text-oxblood" : "text-graphite-faint",
              )}
            >
              {i + 1}
            </span>
            <div>
              <h3 className="font-display text-[1.75rem] leading-tight">{n.title}</h3>
              <p className="mt-2 max-w-md text-[15.5px] leading-[1.7] text-graphite-soft">{n.body}</p>
            </div>
            <p className="col-start-2 mt-3 font-mono text-[10.5px] uppercase leading-relaxed tracking-[0.12em] text-oxblood">
              <span aria-hidden className="mr-2 inline-block h-px w-5 translate-y-[-3px] bg-oxblood" />
              {n.fix}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}
