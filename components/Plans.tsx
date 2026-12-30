import Link from "next/link";
import { Check, Minus } from "lucide-react";
import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";
import GlassCard from "@/components/ui/GlassCard";
import AmbientGlow from "@/components/ui/AmbientGlow";
import { cn } from "@/utils/cn";

interface Tier {
  id: string;
  name: string;
  price: string;
  cadence: string;
  summary: string;
  features: { included: boolean; label: string }[];
  cta?: { label: string; href: string };
  /** Shown instead of a CTA when a pack cannot be purchased yet. */
  note?: string;
  featured?: boolean;
}

/**
 * Pricing — the free restoration is the entry point, and only packs that can
 * actually be bought get a purchase button.
 *
 * Checkout currently creates a single $2.99 / 15-credit order
 * (actions/razorpayCheckout.ts + the Razorpay webhook), so the 50-credit pack
 * is listed without a CTA rather than advertised as buyable.
 */
const tiers: Tier[] = [
  {
    id: "free",
    name: "Free",
    price: "$0",
    cadence: "no account needed",
    summary: "Try the full restoration pipeline on one photo.",
    features: [
      { included: true, label: "1 free restoration every 24 hours" },
      { included: true, label: "Same damage repair, face and colour pipeline" },
      { included: true, label: "Download your result" },
      { included: false, label: "Watermark-free output" },
    ],
    cta: { label: "Restore Photo Free", href: "/#restore" },
  },
  {
    id: "pack-15",
    name: "15 restorations",
    price: "$2.99",
    cadence: "one-time",
    summary: "For a small batch of family photos.",
    featured: true,
    features: [
      { included: true, label: "15 restorations" },
      { included: true, label: "No watermark" },
      { included: true, label: "Saved gallery you can re-download" },
      { included: true, label: "Credits never expire" },
    ],
    cta: { label: "Get 15 restorations", href: "/register" },
  },
  {
    id: "pack-50",
    name: "50 restorations",
    price: "$7.99",
    cadence: "one-time",
    summary: "For a whole album or shoebox.",
    features: [
      { included: true, label: "50 restorations" },
      { included: true, label: "No watermark" },
      { included: true, label: "Saved gallery you can re-download" },
      { included: true, label: "Credits never expire" },
    ],
    note: "Checkout for this pack isn't live yet — contact us and we'll sort it out.",
  },
];

export default function Plans(): React.ReactElement {
  return (
    <Section id="pricing" size="wide">
      <SectionHeading
        eyebrow="Pricing"
        title="Start free, pay only if you want more"
        subtitle="No subscription. Credits are one-time purchases and don't expire."
        className="mb-14"
      />

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3 lg:gap-8">
        {tiers.map((tier) => (
          <div key={tier.id} className="relative">
            {tier.featured && (
              <AmbientGlow className="inset-x-0 top-0 mx-auto h-56 w-56 opacity-70" />
            )}

            <GlassCard
              featured={tier.featured}
              className={cn("flex h-full flex-col p-8", !tier.cta && "opacity-90")}
            >
              {tier.featured && (
                <span className="absolute left-1/2 top-0 -translate-x-1/2 -translate-y-1/2 rounded-full bg-gradient-to-r from-brand-pink to-brand-rose px-3.5 py-1 text-xs font-semibold text-white">
                  Most popular
                </span>
              )}

              <h3 className="text-sm font-semibold uppercase tracking-[0.12em] text-ink-subtle">
                {tier.name}
              </h3>

              <div className="mt-4 flex items-baseline gap-1.5">
                <span className="text-4xl font-semibold tracking-tight text-ink">
                  {tier.price}
                </span>
                <span className="text-sm text-ink-subtle">{tier.cadence}</span>
              </div>

              <p className="mt-3 text-sm leading-relaxed text-ink-subtle">
                {tier.summary}
              </p>

              <ul className="mt-7 flex flex-1 flex-col gap-3.5">
                {tier.features.map((feature) => (
                  <li
                    key={`${tier.id}-${feature.label}`}
                    className={cn(
                      "flex items-start gap-2.5 text-sm",
                      feature.included ? "text-neutral-200" : "text-ink-subtle",
                    )}
                  >
                    {feature.included ? (
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <Minus className="mt-0.5 h-4 w-4 shrink-0 text-ink-subtle" />
                    )}
                    <span className="leading-snug">{feature.label}</span>
                  </li>
                ))}
              </ul>

              {tier.cta ? (
                <Link
                  href={tier.cta.href}
                  className={cn(
                    "mt-8 inline-flex w-full items-center justify-center rounded-full px-6 py-3 text-sm font-semibold transition",
                    tier.featured
                      ? "bg-gradient-to-r from-brand-pink to-brand-rose text-white hover:brightness-110"
                      : "glass text-ink hover:bg-white/[0.07]",
                  )}
                >
                  {tier.cta.label}
                </Link>
              ) : (
                <p className="mt-8 rounded-xl border border-white/10 bg-white/[0.03] px-4 py-3 text-xs leading-relaxed text-ink-subtle">
                  {tier.note}
                </p>
              )}
            </GlassCard>
          </div>
        ))}
      </div>

      <p className="mt-10 text-center text-sm text-ink-subtle">
        Free restorations carry a small Phixl watermark. Credits remove it.
      </p>
    </Section>
  );
}
