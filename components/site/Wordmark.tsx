import Link from "next/link";
import { cn } from "@/utils/cn";

/** Typographic wordmark. Serif "Phixl" with a small mono "AI" set high. */
export default function Wordmark({ className, inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <Link
      href="/"
      className={cn("inline-flex items-start leading-none", inverted ? "text-paper" : "text-graphite", className)}
    >
      <span className="sr-only">Home: </span>
      <span className="font-display text-[1.9rem] tracking-[-0.01em]">Phixl</span>
      <span className="ml-1 mt-1 font-mono text-[0.58rem] font-medium uppercase tracking-[0.18em] text-oxblood">
        AI
      </span>
    </Link>
  );
}
