import Link from "next/link";
import { FREE_SIGNUP_CREDITS, PACKS, perPhoto, usd } from "@/lib/site";
import { cn } from "@/utils/cn";

interface Row {
  name: string;
  price: string;
  unit: string;
  points: string[];
  cta: { label: string; href: string };
  emphasis?: boolean;
}

const [small, large] = PACKS;

const ROWS: Row[] = [
  {
    name: "Photo Lab",
    price: "Free",
    unit: "unlimited",
    points: ["Fix faded scans, colour and tone", "Crop, rotate and export", "Runs in your browser, no upload"],
    cta: { label: "Open the Lab", href: "/photo-lab" },
  },
  {
    name: "New account",
    price: "Free",
    unit: `${FREE_SIGNUP_CREDITS} AI restorations`,
    points: ["Full AI repair, faces and colour", "Output carries a Phixl watermark", "Saved to your gallery"],
    cta: { label: "Create account", href: "/register" },
  },
  {
    name: small.name,
    price: usd(small.priceUsd),
    unit: `${perPhoto(small)} a photo`,
    points: ["No watermark", "Credits never expire", "One-time payment"],
    cta: { label: `Buy ${small.credits} credits`, href: "/register" },
  },
  {
    name: large.name,
    price: usd(large.priceUsd),
    unit: `${perPhoto(large)} a photo`,
    points: ["No watermark", "Credits never expire", "Best price per photo"],
    cta: { label: `Buy ${large.credits} credits`, href: "/register" },
    emphasis: true,
  },
];

/** Typographic price list. Rows separated by rules, one emphasised: no cards. */
export default function PricingTable() {
  return (
    <div className="grid border-y border-graphite/80 md:grid-cols-2 lg:grid-cols-4">
      {ROWS.map((row, i) => (
        <div
          key={row.name}
          className={cn(
            "flex flex-col p-7 sm:p-8",
            i > 0 && "border-t border-rule md:border-t-0",
            i % 2 === 1 && "md:border-l md:border-rule",
            i >= 2 && "md:border-t md:border-rule lg:border-t-0",
            i > 0 && "lg:border-l lg:border-rule",
            row.emphasis && "bg-paper-2",
          )}
        >
          <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-graphite-soft">{row.name}</h2>
          <p className="mt-5 font-display text-6xl leading-none text-graphite">{row.price}</p>
          <p className="mt-2 text-sm text-graphite-soft">{row.unit}</p>
          <ul className="mt-7 flex flex-1 flex-col gap-2.5 border-t border-rule pt-6 text-[15px] text-graphite-soft">
            {row.points.map((p) => (
              <li key={p} className="flex gap-3">
                <span aria-hidden className="mt-[0.7em] h-px w-3 shrink-0 bg-oxblood" />
                {p}
              </li>
            ))}
          </ul>
          <Link
            href={row.cta.href}
            className={cn(
              "mt-8 px-5 py-3 text-center text-sm font-semibold transition-colors",
              row.emphasis
                ? "bg-oxblood text-paper hover:bg-oxblood-deep"
                : "border border-graphite text-graphite hover:bg-graphite hover:text-paper",
            )}
          >
            {row.cta.label}
          </Link>
        </div>
      ))}
    </div>
  );
}
