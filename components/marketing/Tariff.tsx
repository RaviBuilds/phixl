import Link from "next/link";
import { FREE_SIGNUP_CREDITS, PACKS, perPhoto, usd } from "@/lib/site";

interface Line {
  item: string;
  note: string;
  price: string;
}

const [small, large] = PACKS;

const LINES: Line[] = [
  { item: "The Photo Lab", note: "Unlimited · in your browser", price: "Free" },
  { item: `First ${FREE_SIGNUP_CREDITS} AI restorations`, note: "With an account · watermarked", price: "Free" },
  { item: small.name, note: `${perPhoto(small)} a photo · no watermark`, price: usd(small.priceUsd) },
  { item: large.name, note: `${perPhoto(large)} a photo · no watermark`, price: usd(large.priceUsd) },
];

/** A typeset price list: item, leader dots, price. */
export default function Tariff() {
  return (
    <div className="mx-auto max-w-3xl border-y-[3px] border-double border-graphite bg-paper px-5 py-8 sm:px-12 sm:py-12">
      <p className="text-center font-mono text-[10.5px] uppercase tracking-[0.22em] text-graphite-faint">
        Price list · in US dollars
      </p>
      <ul className="mt-8">
        {LINES.map((l) => (
          <li key={l.item} className="border-b border-rule py-5 last:border-b-0">
            <div className="flex items-baseline gap-3">
              <span className="font-display text-[1.6rem] leading-tight sm:text-[2rem]">{l.item}</span>
              <span aria-hidden className="mb-[0.45em] min-w-6 flex-1 border-b-2 border-dotted border-graphite/35" />
              <span className="font-display text-[1.6rem] leading-tight sm:text-[2rem]">{l.price}</span>
            </div>
            <p className="mt-1 font-mono text-[10.5px] uppercase tracking-[0.12em] text-graphite-faint">{l.note}</p>
          </li>
        ))}
      </ul>
      <div className="mt-9 flex flex-col gap-3 sm:flex-row sm:justify-center">
        <Link
          href="/register"
          className="bg-graphite px-7 py-3.5 text-center text-sm font-semibold text-paper transition-colors hover:bg-oxblood"
        >
          Start with {FREE_SIGNUP_CREDITS} free
        </Link>
        <Link
          href="/pricing"
          className="border border-graphite px-7 py-3.5 text-center text-sm font-semibold transition-colors hover:bg-graphite hover:text-paper"
        >
          Pricing details
        </Link>
      </div>
    </div>
  );
}
