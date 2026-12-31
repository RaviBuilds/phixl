"use client";

import { useState } from "react";
import Image, { type StaticImageData } from "next/image";
import { cn } from "@/utils/cn";

interface PrintCompareProps {
  before: StaticImageData;
  after: StaticImageData;
  beforeAlt: string;
  afterAlt: string;
  sizes: string;
  priority?: boolean;
  className?: string;
}

/**
 * A photograph "mounted" like a print, with a before/after divider. The native
 * range input sits invisibly on top, so mouse, touch and keyboard all work and
 * screen readers get a real slider.
 */
export default function PrintCompare({
  before,
  after,
  beforeAlt,
  afterAlt,
  sizes,
  priority,
  className,
}: PrintCompareProps) {
  const [pos, setPos] = useState(50);

  return (
    <div className={cn("print-frame", className)}>
      <div className="relative aspect-square w-full overflow-hidden bg-paper-3">
        <Image src={after} alt={afterAlt} fill sizes={sizes} priority={priority} className="object-cover" />
        <div className="absolute inset-0" style={{ clipPath: `inset(0 ${100 - pos}% 0 0)` }}>
          <Image src={before} alt={beforeAlt} fill sizes={sizes} priority={priority} className="object-cover" />
        </div>

        <div className="pointer-events-none absolute inset-y-0 w-px bg-paper shadow-[0_0_0_1px_rgb(29_26_21/0.25)]" style={{ left: `${pos}%` }} />
        <div
          aria-hidden
          className="pointer-events-none absolute top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-graphite/25 bg-paper font-mono text-xs text-graphite shadow-md"
          style={{ left: `${pos}%` }}
        >
          ‹ ›
        </div>

        <span className="pointer-events-none absolute bottom-3 left-3 bg-graphite/85 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-paper">
          Before
        </span>
        <span className="pointer-events-none absolute bottom-3 right-3 bg-graphite/85 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-paper">
          After
        </span>

        <input
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={pos}
          onChange={(e) => setPos(Number(e.target.value))}
          aria-label="Compare before and after"
          className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
        />
      </div>
    </div>
  );
}
