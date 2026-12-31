import { cn } from "@/utils/cn";

/** Small label above a heading: a short rule, then mono caps. No pill, no fill. */
export default function Kicker({
  children,
  className,
  inverted = false,
}: {
  children: React.ReactNode;
  className?: string;
  inverted?: boolean;
}) {
  return (
    <p
      className={cn(
        "flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.18em]",
        inverted ? "text-paper/60" : "text-graphite-faint",
        className,
      )}
    >
      <span aria-hidden className={cn("h-px w-8", inverted ? "bg-paper/40" : "bg-oxblood")} />
      {children}
    </p>
  );
}
