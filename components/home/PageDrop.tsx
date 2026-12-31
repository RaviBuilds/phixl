"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { stashFile } from "@/lib/lab/handoff";

/**
 * Makes the whole page a drop target. A photograph dropped anywhere is parked
 * in this browser's own storage and opened in the Photo Lab. Nothing is sent
 * to a server.
 */
export default function PageDrop() {
  const router = useRouter();
  const [over, setOver] = useState(false);
  const depth = useRef(0);

  useEffect(() => {
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes("Files");

    const enter = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current += 1;
      setOver(true);
    };
    const leave = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current = Math.max(0, depth.current - 1);
      if (depth.current === 0) setOver(false);
    };
    const overFn = (e: DragEvent) => {
      if (hasFiles(e)) e.preventDefault();
    };
    const drop = async (e: DragEvent) => {
      if (!hasFiles(e)) return;
      depth.current = 0;
      setOver(false);
      // The hero's own drop zone already handled it.
      if (e.defaultPrevented) return;
      e.preventDefault();
      const file = Array.from(e.dataTransfer?.files ?? []).find((f) => f.type.startsWith("image/"));
      if (!file) return;
      await stashFile("lab", file);
      router.push("/photo-lab");
    };

    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", overFn);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", overFn);
      window.removeEventListener("drop", drop);
    };
  }, [router]);

  if (!over) return null;
  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-[80] flex items-center justify-center bg-paper/92 p-6"
    >
      <div className="flex h-full w-full flex-col items-center justify-center border-2 border-dashed border-oxblood text-center">
        <p className="font-display text-[clamp(2.6rem,7vw,6rem)] leading-none text-graphite">
          Let go<em className="text-oxblood">.</em>
        </p>
        <p className="mt-5 font-mono text-xs uppercase tracking-[0.16em] text-graphite-soft">
          It opens in the Photo Lab, on this device. Nothing is uploaded.
        </p>
      </div>
    </div>
  );
}
