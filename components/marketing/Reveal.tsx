"use client";

import { useEffect, useRef } from "react";
import { cn } from "@/utils/cn";

/**
 * Fades its children up once, the first time they scroll into view.
 * Without JavaScript (or with reduced motion) content is simply visible:
 * the hidden state only applies under `html.js` (see app/layout.tsx).
 */
export default function Reveal({
  children,
  className,
  delay = 0,
}: {
  children: React.ReactNode;
  className?: string;
  delay?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // Already scrolled past (e.g. the visitor scrolled before hydration): show now.
    if (el.getBoundingClientRect().top < window.innerHeight * 0.9) {
      el.dataset.shown = "";
      return;
    }
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.dataset.shown = "";
          io.disconnect();
        }
      },
      { rootMargin: "0px 0px -10% 0px", threshold: 0.08 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  return (
    <div ref={ref} data-reveal="" className={cn(className)} style={delay ? { transitionDelay: `${delay}ms` } : undefined}>
      {children}
    </div>
  );
}
