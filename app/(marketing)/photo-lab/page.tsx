import type { Metadata } from "next";
import Container from "@/components/site/Container";
import Kicker from "@/components/marketing/Kicker";
import JsonLd from "@/components/marketing/JsonLd";
import LabApp from "@/components/lab/LabApp";
import { SITE_URL } from "@/lib/site";

const DESCRIPTION =
  "Free online photo tools for old pictures: fix faded scans, remove colour casts, lift shadows, black & white, crop and resize. Runs in your browser. Your photo is never uploaded.";

export const metadata: Metadata = {
  title: "Free Photo Lab: Fix Faded Old Photos Online",
  description: DESCRIPTION,
  alternates: { canonical: "/photo-lab" },
  openGraph: { url: "/photo-lab", title: "Free Photo Lab | Phixl AI", description: DESCRIPTION },
};

export default function PhotoLabPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebApplication",
          name: "Phixl Photo Lab",
          url: `${SITE_URL}/photo-lab`,
          applicationCategory: "MultimediaApplication",
          operatingSystem: "Web browser",
          description: DESCRIPTION,
          offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
        }}
      />

      <section className="border-b border-rule">
        <Container className="pb-8 pt-10 sm:pt-14">
          <Kicker>Free · Private · In your browser</Kicker>
          <h1 className="mt-6 max-w-3xl font-display text-[clamp(2.8rem,6.5vw,5.2rem)] leading-[0.97] tracking-[-0.025em]">
            The Photo Lab
          </h1>
          <p className="mt-5 max-w-2xl text-[17px] leading-[1.7] text-graphite-soft">
            Correct faded, yellowed or dark scans, then save the result. Your photo is opened on this device and is
            never uploaded.
          </p>
        </Container>
      </section>

      <section className="py-8 sm:py-10">
        <Container>
          <LabApp />
        </Container>
      </section>

      <section className="border-t border-rule">
        <Container className="grid gap-10 py-16 md:grid-cols-3">
          {[
            ["Private by design", "Editing happens in your browser. The picture is not sent to a server, stored, or used for anything else."],
            ["What it can do", "Brightness, contrast, shadows, colour strength, warmth, black & white, sepia, sharpening, crop, rotate and export."],
            ["What it can't do", "It cannot repair cracks, tears or missing detail, or rebuild faces. That is what AI restoration is for."],
          ].map(([t, d]) => (
            <div key={t} className="border-t border-graphite/80 pt-5">
              <h2 className="font-display text-3xl">{t}</h2>
              <p className="mt-3 text-[16px] leading-[1.7] text-graphite-soft">{d}</p>
            </div>
          ))}
        </Container>
      </section>
    </>
  );
}
