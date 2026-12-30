"use client";

import { useId, useState } from "react";
import Image, { type StaticImageData } from "next/image";
import { cn } from "@/utils/cn";

interface CompareSliderProps {
  before: StaticImageData | string;
  after: StaticImageData | string;
  beforeAlt: string;
  afterAlt: string;
  /** Tailwind aspect ratio class, e.g. "aspect-square". */
  aspectClassName?: string;
  /** Skip the image optimizer (runtime results, blob: URLs). */
  unoptimized?: boolean;
  priority?: boolean;
  sizes?: string;
  className?: string;
  beforeLabel?: string;
  afterLabel?: string;
}

/**
 * CompareSlider — the product's hero interaction.
 *
 * A native range input sits transparently over the frame, which buys three
 * things for free and without a dependency: precise touch dragging on mobile,
 * full keyboard control (arrows / Home / End), and correct screen-reader
 * semantics. The visible handle is a pointer-events-none decoration that
 * tracks the input value, so there is no drag-lag.
 */
export default function CompareSlider({
  before,
  after,
  beforeAlt,
  afterAlt,
  aspectClassName = "aspect-square",
  unoptimized = false,
  priority = false,
  sizes = "(max-width: 768px) 100vw, 640px",
  className,
  beforeLabel = "Before",
  afterLabel = "After",
}: CompareSliderProps): React.ReactElement {
  const [position, setPosition] = useState(50);
  const labelId = useId();

  return (
    <figure className={cn("w-full", className)}>
      <div
        className={cn(
          "group relative w-full select-none overflow-hidden rounded-2xl",
          "border border-white/10 bg-surface-1 shadow-[0_24px_70px_-30px_rgba(0,0,0,0.9)]",
          aspectClassName,
        )}
      >
        {/* Restored image sits underneath and is revealed as the handle moves. */}
        <Image
          src={after}
          alt={afterAlt}
          fill
          sizes={sizes}
          priority={priority}
          unoptimized={unoptimized}
          className="pointer-events-none object-cover"
        />

        <div
          className="absolute inset-0 z-10"
          style={{
            clipPath: `polygon(0 0, ${position}% 0, ${position}% 100%, 0 100%)`,
          }}
        >
          <Image
            src={before}
            alt={beforeAlt}
            fill
            sizes={sizes}
            priority={priority}
            unoptimized={unoptimized}
            className="pointer-events-none object-cover"
          />
        </div>

        {/* Corner labels — readable over any photo thanks to the scrim. */}
        <span className="pointer-events-none absolute left-3 top-3 z-20 rounded-full bg-black/55 px-3 py-1 text-[0.7rem] font-medium uppercase tracking-[0.12em] text-white/90 backdrop-blur-sm">
          {beforeLabel}
        </span>
        <span className="pointer-events-none absolute right-3 top-3 z-20 rounded-full bg-brand-pink/85 px-3 py-1 text-[0.7rem] font-medium uppercase tracking-[0.12em] text-white backdrop-blur-sm">
          {afterLabel}
        </span>

        <input
          id={labelId}
          type="range"
          min={0}
          max={100}
          step={0.5}
          value={position}
          onChange={(event) => setPosition(Number(event.target.value))}
          aria-label="Reveal the restored photo. Use the arrow keys to compare."
          aria-valuetext={`${Math.round(position)}% of the original photo shown`}
          className="absolute inset-0 z-30 h-full w-full cursor-ew-resize opacity-0 touch-pan-y"
        />

        {/* Handle: decoration only, so dragging is never intercepted twice. */}
        <div
          className="pointer-events-none absolute bottom-0 top-0 z-20 w-px bg-white/90 shadow-[0_0_18px_rgba(0,0,0,0.65)]"
          style={{ left: `${position}%`, transform: "translateX(-50%)" }}
        >
          <span className="absolute left-1/2 top-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 shadow-xl ring-1 ring-black/10 transition-transform duration-200 group-hover:scale-105">
            <svg
              viewBox="0 0 24 24"
              aria-hidden="true"
              className="h-4 w-4 text-neutral-900"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 6 4 12l5 6" />
              <path d="m15 6 5 6-5 6" />
            </svg>
          </span>
        </div>
      </div>
    </figure>
  );
}
