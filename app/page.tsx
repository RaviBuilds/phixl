import type { Metadata } from "next";
import Hero from "@/components/home/Hero";
import CompareShowcase from "@/components/home/CompareShowcase";
import Restores from "@/components/home/Restores";
import Examples from "@/components/home/Examples";
import HowItWorks from "@/components/HowItWorks";
import Privacy from "@/components/home/Privacy";
import Plans from "@/components/Plans";
import FAQ from "@/components/FAQ";
import FinalCta from "@/components/home/FinalCta";
import { createClient } from "@/utils/supabase/server";
import { faqs } from "@/lib/faqs";

const TITLE = "Restore Old Photos With AI | Phixl AI";
const DESCRIPTION =
  "Repair scratches, fading and blur in old family photos with AI. Restore one photo free — no account needed. Natural-looking results in a couple of minutes.";

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  // Search intent, not a keyword dump: each phrase maps to a real capability.
  keywords: [
    "AI photo restoration",
    "restore old photos with AI",
    "old photo restoration",
    "restore damaged photos",
    "AI photo enhancer",
    "restore blurry photos",
    "colorize old photos",
  ],
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: "/",
    siteName: "Phixl AI",
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Phixl AI — restore old photos with AI",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: ["/og-image.png"],
  },
};

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL ?? "https://www.phixl.online";

/**
 * Structured data. Only what is genuinely true and visible on the page:
 *  - FAQPage mirrors the rendered FAQ word for word.
 *  - SoftwareApplication carries the two real price points.
 * No aggregateRating / review markup — we have no reviews to report.
 */
const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "SoftwareApplication",
      name: "Phixl AI",
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web browser",
      url: SITE_URL,
      description: DESCRIPTION,
      offers: [
        {
          "@type": "Offer",
          name: "Free restoration",
          price: "0",
          priceCurrency: "USD",
          description: "One AI photo restoration every 24 hours, no account required.",
        },
        {
          "@type": "Offer",
          name: "15 restorations",
          price: "2.99",
          priceCurrency: "USD",
        },
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: faqs.map((faq) => ({
        "@type": "Question",
        name: faq.question,
        acceptedAnswer: { "@type": "Answer", text: faq.answer },
      })),
    },
  ],
};

export default async function Home(): Promise<React.ReactElement> {
  // Signed-in visitors are routed to the credit flow instead of the free one.
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <main className="bg-canvas">
      <script
        type="application/ld+json"
        // Static, server-authored JSON — no user input is interpolated.
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />

      <div id="restore" className="scroll-mt-24">
        <Hero isAuthenticated={Boolean(user)} />
      </div>

      <CompareShowcase />
      <Restores />
      <Examples />
      <HowItWorks />
      <Privacy />
      <Plans />
      <FAQ />
      <FinalCta />
    </main>
  );
}
