import type { Metadata } from "next";
import Link from "next/link";
import Container from "@/components/site/Container";
import Kicker from "@/components/marketing/Kicker";
import PricingTable from "@/components/marketing/PricingTable";
import JsonLd from "@/components/marketing/JsonLd";
import { FREE_SIGNUP_CREDITS, PACKS, SITE_URL } from "@/lib/site";

const DESCRIPTION = `Phixl AI pricing: a free Photo Lab, ${FREE_SIGNUP_CREDITS} free AI restorations for new accounts, then credit packs from $${PACKS[0].priceUsd.toFixed(2)}. No subscription, credits never expire.`;

export const metadata: Metadata = {
  title: "Pricing",
  description: DESCRIPTION,
  alternates: { canonical: "/pricing" },
  openGraph: { url: "/pricing", title: "Pricing | Phixl AI", description: DESCRIPTION },
};

const NOTES: [string, string][] = [
  ["Free credits and the watermark", `New accounts start with ${FREE_SIGNUP_CREDITS} restorations. Results made with free credits carry a small Phixl watermark. Results made with purchased credits do not.`],
  ["Failed restorations", "If a restoration fails or times out, the credit is returned to your account automatically."],
  ["Payments and refunds", "Payments are handled by Razorpay. Credits are digital and used immediately, so sales are final; the refund policy explains the exceptions."],
];

export default function PricingPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Product",
          name: "Phixl AI photo restoration credits",
          url: `${SITE_URL}/pricing`,
          description: DESCRIPTION,
          offers: PACKS.map((p) => ({
            "@type": "Offer",
            name: p.name,
            price: p.priceUsd.toFixed(2),
            priceCurrency: "USD",
            availability: "https://schema.org/InStock",
          })),
        }}
      />
      <section className="border-b border-rule">
        <Container className="py-14 sm:py-20">
          <Kicker>Pricing</Kicker>
          <h1 className="mt-6 max-w-3xl font-display text-[clamp(2.8rem,6.5vw,5.2rem)] leading-[0.97] tracking-[-0.025em]">
            Pay for restorations, not for a plan.
          </h1>
          <p className="mt-6 max-w-2xl text-[17px] leading-[1.7] text-graphite-soft">
            One credit is one AI restoration. Buy a pack once and use it whenever you like. There is nothing to
            cancel and credits never expire.
          </p>
        </Container>
      </section>

      <section className="border-b border-rule">
        <Container className="py-14 sm:py-20">
          <PricingTable />
        </Container>
      </section>

      <section>
        <Container className="grid gap-10 py-16 md:grid-cols-3">
          {NOTES.map(([t, d]) => (
            <div key={t} className="border-t border-graphite/80 pt-5">
              <h2 className="font-display text-3xl">{t}</h2>
              <p className="mt-3 text-[16px] leading-[1.7] text-graphite-soft">{d}</p>
              {t === "Payments and refunds" && (
                <Link href="/refund-policy" className="mt-3 inline-block text-sm underline underline-offset-4 hover:text-oxblood">
                  Read the refund policy
                </Link>
              )}
            </div>
          ))}
        </Container>
      </section>
    </>
  );
}
