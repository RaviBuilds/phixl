import { cn } from "@/utils/cn";

export const inputClass =
  "mt-2 w-full border border-graphite/30 bg-[#fbf8f1] px-4 py-3 text-[16px] text-graphite placeholder:text-graphite-faint transition-colors focus:border-graphite focus:outline-none";

export function Field({
  label,
  hint,
  ...props
}: React.InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string }) {
  return (
    <label className="block text-sm font-medium text-graphite">
      {label}
      <input {...props} className={cn(inputClass, props.className)} />
      {hint && <span className="mt-1.5 block text-xs font-normal text-graphite-faint">{hint}</span>}
    </label>
  );
}

export function PrimaryButton({ className, ...props }: React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      {...props}
      className={cn(
        "w-full cursor-pointer bg-graphite px-6 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-oxblood disabled:cursor-default disabled:opacity-60",
        className,
      )}
    />
  );
}

export function FormMessage({ kind, children }: { kind: "error" | "success"; children: React.ReactNode }) {
  return (
    <p
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "border-l-2 px-4 py-3 text-sm",
        kind === "error" ? "border-oxblood bg-oxblood/[0.06] text-oxblood-deep" : "border-graphite bg-paper-2 text-graphite",
      )}
    >
      {children}
    </p>
  );
}

export function Divider({ children }: { children: React.ReactNode }) {
  return (
    <div className="my-7 flex items-center gap-4 font-mono text-[10.5px] uppercase tracking-[0.16em] text-graphite-faint">
      <span className="h-px flex-1 bg-rule" />
      {children}
      <span className="h-px flex-1 bg-rule" />
    </div>
  );
}
