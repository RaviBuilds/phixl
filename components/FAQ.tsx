"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import SectionHeading from "@/components/ui/SectionHeading";
import { faqs } from "@/lib/faqs";
import { cn } from "@/utils/cn";

export default function FAQ(): React.ReactElement {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="faq" className="relative w-full px-6 py-24 md:py-28">
      <div className="mx-auto w-full max-w-3xl">
        <SectionHeading
          eyebrow="FAQ"
          title="Questions people actually ask"
          subtitle="What Phixl does, what it costs, and what happens to your photo."
          className="mb-14"
        />

        <ul className="flex flex-col gap-3">
          {faqs.map((faq, index) => {
            const isOpen = openIndex === index;
            const panelId = `faq-panel-${index}`;
            const buttonId = `faq-button-${index}`;

            return (
              <li key={faq.question}>
                <div
                  className={cn(
                    "glass overflow-hidden rounded-xl transition-colors duration-300",
                    isOpen
                      ? "border-brand-pink/25 bg-white/[0.05]"
                      : "hover:border-white/20",
                  )}
                >
                  <h3>
                    <button
                      id={buttonId}
                      type="button"
                      onClick={() => setOpenIndex(isOpen ? null : index)}
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      className="flex w-full items-center justify-between gap-4 p-5 text-left text-[1.02rem] font-semibold text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-brand-pink/50 sm:p-6"
                    >
                      {faq.question}
                      <span
                        className={cn(
                          "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-colors",
                          isOpen ? "bg-brand-pink/15" : "bg-white/5",
                        )}
                      >
                        <ChevronDown
                          aria-hidden="true"
                          className={cn(
                            "h-4 w-4 transition-transform duration-300",
                            isOpen
                              ? "rotate-180 text-brand-rose"
                              : "text-ink-subtle",
                          )}
                        />
                      </span>
                    </button>
                  </h3>

                  <div
                    id={panelId}
                    role="region"
                    aria-labelledby={buttonId}
                    hidden={!isOpen}
                  >
                    <p className="px-5 pb-6 text-sm leading-relaxed text-neutral-200 sm:px-6">
                      {faq.answer}
                    </p>
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}
