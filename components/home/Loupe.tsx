"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image, { getImageProps, type StaticImageData } from "next/image";
import { cn } from "@/utils/cn";

interface LoupeProps {
  before: StaticImageData;
  after: StaticImageData;
  beforeAlt: string;
  afterAlt: string;
  sizes: string;
  /** Where the loupe rests when nobody is pointing at the print (fractions). */
  rest?: { x: number; y: number };
  priority?: boolean;
  className?: string;
}

const ZOOM = 1.55;

/**
 * A conservator's loupe over a print. The print shows the original; the lens
 * shows the restored image, magnified. Moves with the pointer (mouse) or to
 * wherever you touch (touch). Parks over the face when idle so the result is
 * visible without any interaction.
 *
 * A toggle swaps the whole print for keyboard and screen-reader users.
 */
export default function Loupe({
  before,
  after,
  beforeAlt,
  afterAlt,
  sizes,
  rest = { x: 0.5, y: 0.32 },
  priority,
  className,
}: LoupeProps) {
  const boxRef = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 0, h: 0 });
  const [pos, setPos] = useState(rest);
  const [tracking, setTracking] = useState(false);
  const [showAll, setShowAll] = useState(false);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setBox({ w: width, h: height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const moveTo = useCallback((clientX: number, clientY: number) => {
    const r = boxRef.current?.getBoundingClientRect();
    if (!r) return;
    setPos({
      x: Math.min(1, Math.max(0, (clientX - r.left) / r.width)),
      y: Math.min(1, Math.max(0, (clientY - r.top) / r.height)),
    });
  }, []);

  // The lens is a CSS background, so get an optimised URL from next/image
  // instead of shipping the raw JPEG.
  const lensSrc = getImageProps({ src: after, alt: "", width: 1100, quality: 78 }).props.src;

  const lens = Math.round(Math.max(120, Math.min(220, box.w * 0.4)));
  const radius = lens / 2;
  const cx = pos.x * box.w;
  const cy = pos.y * box.h;

  return (
    <div className={cn("print-frame", className)}>
      <div
        ref={boxRef}
        className="relative aspect-square w-full touch-pan-y overflow-hidden bg-paper-3 md:cursor-none"
        onPointerMove={(e) => {
          if (e.pointerType === "mouse" || e.buttons) {
            setTracking(true);
            moveTo(e.clientX, e.clientY);
          }
        }}
        onPointerDown={(e) => {
          setTracking(true);
          moveTo(e.clientX, e.clientY);
        }}
        onPointerLeave={() => {
          setTracking(false);
          setPos(rest);
        }}
      >
        <Image src={before} alt={beforeAlt} fill sizes={sizes} priority={priority} className="object-cover" />

        {/* Full restored print, for the toggle. */}
        <Image
          src={after}
          alt={afterAlt}
          fill
          sizes={sizes}
          loading="lazy"
          className={cn("object-cover transition-opacity duration-500", showAll ? "opacity-100" : "opacity-0")}
        />

        {box.w > 0 && !showAll && (
          <div
            aria-hidden
            className={cn(
              "pointer-events-none absolute rounded-full",
              !tracking && "transition-[left,top] duration-700 ease-[cubic-bezier(.2,.7,.2,1)]",
            )}
            style={{
              width: lens,
              height: lens,
              left: cx - radius,
              top: cy - radius,
              backgroundImage: `url(${lensSrc})`,
              backgroundSize: `${box.w * ZOOM}px ${box.h * ZOOM}px`,
              backgroundPosition: `${-(cx * ZOOM - radius)}px ${-(cy * ZOOM - radius)}px`,
              backgroundRepeat: "no-repeat",
              boxShadow:
                "0 0 0 1px rgb(29 26 21 / .55), 0 0 0 7px rgb(251 248 241 / .92), 0 0 0 8px rgb(29 26 21 / .18), 0 22px 40px -12px rgb(29 26 21 / .6)",
            }}
          />
        )}

        <span className="pointer-events-none absolute left-3 top-3 bg-graphite/85 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.14em] text-paper">
          {showAll ? "Restored" : "Original · restored in the lens"}
        </span>
      </div>

      <div className="mt-[clamp(0.5rem,1.6vw,0.9rem)] flex items-center justify-between gap-4">
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-graphite-faint">
          Plate 01 · sample restoration
        </span>
        <button
          type="button"
          aria-pressed={showAll}
          onClick={() => setShowAll((v) => !v)}
          className="cursor-pointer font-mono text-[10px] uppercase tracking-[0.14em] text-graphite underline-offset-4 hover:text-oxblood hover:underline"
        >
          {showAll ? "Show original" : "Show restored"}
        </button>
      </div>
    </div>
  );
}
