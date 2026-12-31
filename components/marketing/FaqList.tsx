import type { Faq } from "@/lib/faqs";

/** Native <details>: keyboard accessible, no JavaScript, works with JSON-LD. */
export default function FaqList({ items }: { items: Faq[] }) {
  return (
    <div className="border-t border-graphite/80">
      {items.map((f) => (
        <details key={f.question} className="group border-b border-rule">
          <summary className="flex cursor-pointer items-start justify-between gap-6 py-6 text-left">
            <span className="font-display text-2xl leading-snug text-graphite sm:text-[1.7rem]">
              {f.question}
            </span>
            <span
              aria-hidden
              className="faq-plus mt-2 shrink-0 font-mono text-xl leading-none text-oxblood transition-transform duration-200"
            >
              +
            </span>
          </summary>
          <p className="max-w-3xl pb-7 pr-10 text-[17px] leading-[1.7] text-graphite-soft">{f.answer}</p>
        </details>
      ))}
    </div>
  );
}
