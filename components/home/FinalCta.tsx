import Link from "next/link";
import AmbientGlow from "@/components/ui/AmbientGlow";

/**
 * FinalCta — one last, quiet ask. Points back to the hero uploader rather than
 * to a sign-up wall, because the free restoration is the conversion event.
 */
export default function FinalCta(): React.ReactElement {
  return (
    <section className="relative w-full px-6 pb-28 pt-8 md:pb-32">
      <div className="relative mx-auto w-full max-w-4xl overflow-hidden rounded-3xl border border-white/10 bg-surface-1 px-6 py-14 text-center sm:px-12">
        <AmbientGlow className="inset-x-0 -top-16 mx-auto h-72 w-72 opacity-60" />

        <h2 className="text-balance text-3xl font-semibold leading-tight tracking-tight text-ink md:text-4xl">
          Bring one old photo back today
        </h2>
        <p className="mx-auto mt-4 max-w-xl text-pretty leading-relaxed text-neutral-200">
          One restoration, free, no account. If you like what you get, credits
          start at $2.99.
        </p>

        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row">
          <Link
            href="/#restore"
            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gradient-to-r from-brand-pink to-brand-rose px-7 py-3.5 text-base font-semibold text-white shadow-[0_10px_30px_-10px_rgba(236,72,153,0.55)] transition hover:brightness-110 sm:w-auto"
          >
            Restore Photo Free
          </Link>
          <Link
            href="/#how-it-works"
            className="glass inline-flex w-full items-center justify-center rounded-full px-7 py-3.5 text-base font-semibold text-ink transition hover:bg-white/[0.07] sm:w-auto"
          >
            See How It Works
          </Link>
        </div>
      </div>
    </section>
  );
}
