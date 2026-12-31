import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import before from "@/public/img1.jpg";
import after from "@/public/img2.jpg";
import plate1 from "@/public/old-img1.jpg";
import plate2 from "@/public/old-img2.jpg";
import plate3 from "@/public/old-img3.jpg";
import plate4 from "@/public/old-img4.jpg";
import Container from "@/components/site/Container";
import HeroDrop from "@/components/site/HeroDrop";
import Loupe from "@/components/home/Loupe";
import PageDrop from "@/components/home/PageDrop";
import Specimen, { type SpecimenNote } from "@/components/home/Specimen";
import Kicker from "@/components/marketing/Kicker";
import Reveal from "@/components/marketing/Reveal";
import FaqList from "@/components/marketing/FaqList";
import Tariff from "@/components/marketing/Tariff";
import JsonLd from "@/components/marketing/JsonLd";
import { faqs } from "@/lib/faqs";
import { FREE_SIGNUP_CREDITS, PACKS, SITE_URL, perPhoto } from "@/lib/site";

const TITLE = "Phixl AI | Restore Old Family Photographs";
const DESCRIPTION =
  "Fix faded, cracked and damaged family photos. A free Photo Lab that never uploads your picture, and AI restoration for tears, lost detail and faces.";

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: { type: "website", url: "/", siteName: "Phixl AI", title: TITLE, description: DESCRIPTION },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/#org`,
      name: "Phixl AI",
      url: SITE_URL,
      logo: `${SITE_URL}/android-chrome-512x512.png`,
    },
    { "@type": "WebSite", "@id": `${SITE_URL}/#site`, url: SITE_URL, name: "Phixl AI", publisher: { "@id": `${SITE_URL}/#org` } },
    {
      "@type": "SoftwareApplication",
      name: "Phixl AI",
      applicationCategory: "MultimediaApplication",
      operatingSystem: "Web browser",
      url: SITE_URL,
      description: DESCRIPTION,
      offers: [
        { "@type": "Offer", name: "Photo Lab", price: "0", priceCurrency: "USD" },
        ...PACKS.map((p) => ({ "@type": "Offer", name: p.name, price: p.priceUsd.toFixed(2), priceCurrency: "USD" })),
      ],
    },
    {
      "@type": "FAQPage",
      mainEntity: faqs.map((f) => ({
        "@type": "Question",
        name: f.question,
        acceptedAnswer: { "@type": "Answer", text: f.answer },
      })),
    },
  ],
};

const NOTES: SpecimenNote[] = [
  {
    x: 0.2,
    y: 0.17,
    title: "Crazing",
    body: "A web of fine cracks where the emulsion dried out and split. It runs through the background and across the face.",
    fix: "AI · damage repair",
  },
  {
    x: 0.56,
    y: 0.44,
    title: "A crack through the face",
    body: "The hardest kind of damage: it cuts through the eyes and mouth, the features that make the person who they are.",
    fix: "AI · face rebuilt at high fidelity",
  },
  {
    x: 0.3,
    y: 0.83,
    title: "Lifted surface",
    body: "Pieces of the image layer have flaked away, leaving white paper showing through.",
    fix: "AI · damage repair",
  },
  {
    x: 0.84,
    y: 0.62,
    title: "Fading and a warm cast",
    body: "The tones have drifted towards a pale, uneven brown. This is the one problem sliders can fix.",
    fix: "Photo Lab · free auto-fix",
  },
];

const RULES = [
  {
    n: "I",
    title: "We don\u2019t invent faces.",
    body: "Faces are rebuilt at a high-fidelity setting that holds on to the person\u2019s own features and age. Where detail is truly gone, the result is a careful estimate, and we say so.",
  },
  {
    n: "II",
    title: "Your original isn\u2019t kept.",
    body: "An upload for AI restoration is deleted the moment the job ends. The free Photo Lab never uploads anything at all.",
  },
  {
    n: "III",
    title: "No training, no selling.",
    body: "Your photographs are not used to train AI models and are not sold to anyone. They are yours.",
  },
  {
    n: "IV",
    title: "You pay for results.",
    body: "If a restoration fails or times out, its credit comes back to your account by itself. You don\u2019t have to ask.",
  },
];

const [, large] = PACKS;

export default function HomePage() {
  return (
    <>
      <JsonLd data={structuredData} />
      <PageDrop />

      {/* ───────────────────────── Masthead ───────────────────────── */}
      <div className="border-b border-rule">
        <Container className="flex h-10 items-center justify-between gap-6 font-mono text-[10.5px] uppercase tracking-[0.16em] text-graphite-faint">
          <span>A restoration studio for family photographs</span>
          <span className="hidden md:inline">Photo Lab · free, in your browser</span>
          <span className="hidden sm:inline">AI restoration · from {perPhoto(large)} a photo</span>
        </Container>
      </div>

      {/* ───────────────────────── Hero ───────────────────────── */}
      <section className="relative overflow-hidden border-b border-rule">
        <Container className="grid gap-12 pb-20 pt-12 sm:pt-16 lg:grid-cols-12 lg:gap-x-8 lg:gap-y-0 lg:pb-28 lg:pt-20">
          <div className="relative z-10 lg:col-span-7 lg:row-start-1">
            <h1 className="rise font-display text-[clamp(3.6rem,8vw,7.6rem)] leading-[0.9] tracking-[-0.035em] text-graphite">
              <span className="block">
                Some
                <span
                  aria-hidden
                  className="relative mx-[0.12em] inline-block h-[0.74em] w-[0.6em] translate-y-[0.04em] rotate-[-4deg] overflow-hidden bg-[#fbf8f1] p-[0.045em] align-baseline shadow-[0_0_0_1px_rgb(29_26_21/.12),0_10px_18px_-10px_rgb(29_26_21/.5)]"
                >
                  <Image src={plate2} alt="" fill sizes="80px" className="object-cover p-[0.045em]" />
                </span>
                photographs
              </span>
              <span className="block">only exist</span>
              <span className="block">
                <em className="text-oxblood">once.</em>
              </span>
            </h1>
          </div>

          <div className="rise rise-2 relative lg:col-span-5 lg:col-start-8 lg:row-span-2 lg:row-start-1 lg:pt-6">
            {/* a second print, half-hidden behind the first */}
            <div
              aria-hidden
              className="print-frame absolute -right-6 -top-4 hidden w-[58%] rotate-[7deg] sm:block lg:-right-10 lg:top-0"
            >
              <Image src={plate3} alt="" sizes="260px" className="aspect-[4/5] w-full object-cover opacity-95" />
            </div>
            <Loupe
              before={before}
              after={after}
              beforeAlt="A grainy, faded black-and-white photograph of a toddler on an adult's lap"
              afterAlt="The same photograph restored: clear detail and natural colour"
              sizes="(max-width: 1024px) 92vw, 500px"
              rest={{ x: 0.5, y: 0.27 }}
              priority
              className="relative rotate-[-1.6deg]"
            />
            <p className="mt-5 max-w-xs font-mono text-[10.5px] uppercase leading-relaxed tracking-[0.14em] text-graphite-faint">
              <span className="hidden md:inline">Move across the print.</span>
              <span className="md:hidden">Touch the print.</span> The lens shows the restored photograph.
            </p>
          </div>

          <div className="lg:col-span-7 lg:row-start-2">
            <div className="rise rise-2 grid gap-10 sm:grid-cols-[1fr_auto] lg:mt-12 lg:max-w-[40rem] lg:grid-cols-1">
              <p className="max-w-[33rem] text-[19px] leading-[1.65] text-graphite-soft">
                Faded in an album, cracked in a wallet, folded in a drawer for sixty years. Phixl helps you bring
                them back: free in your browser for fading and colour, and with AI when the damage runs deeper.
              </p>
            </div>

            <div className="rise rise-3 mt-9 max-w-[36rem]">
              <HeroDrop />
              <p className="mt-4 text-sm leading-relaxed text-graphite-soft">
                You can also drop a photo anywhere on this page. Need the AI?{" "}
                <Link href="/register" className="text-graphite underline underline-offset-4 hover:text-oxblood">
                  Create an account
                </Link>{" "}
                and restore {FREE_SIGNUP_CREDITS} photos free.
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* ───────────────────────── House rules ───────────────────────── */}
      <section className="border-b border-rule">
        <Container className="py-20 sm:py-28">
          <Reveal className="flex flex-col justify-between gap-6 border-b border-graphite pb-8 lg:flex-row lg:items-end">
            <h2 className="max-w-3xl text-balance font-display text-[clamp(2.6rem,5.4vw,4.6rem)] leading-[0.98] tracking-[-0.02em]">
              Four rules for handling <em className="text-oxblood">someone&rsquo;s grandmother.</em>
            </h2>
            <Kicker className="shrink-0">House rules</Kicker>
          </Reveal>
          <div className="grid sm:grid-cols-2 lg:grid-cols-4">
            {RULES.map((r, i) => (
              <Reveal
                key={r.n}
                delay={i * 90}
                className={`border-rule pt-9 pb-2 sm:pr-8 lg:px-7 ${i > 0 ? "border-t sm:border-t-0" : ""} ${i % 2 === 1 ? "sm:border-l sm:pl-8" : ""} ${i >= 2 ? "sm:border-t lg:border-t-0" : ""} ${i > 0 ? "lg:border-l" : "lg:pl-0"}`}
              >
                <p className="font-display text-5xl italic leading-none text-oxblood">{r.n}</p>
                <h3 className="mt-6 font-display text-[1.75rem] leading-[1.1]">{r.title}</h3>
                <p className="mt-3 text-[15.5px] leading-[1.7] text-graphite-soft">{r.body}</p>
              </Reveal>
            ))}
          </div>
        </Container>
      </section>

      {/* ───────────────────────── Specimen ───────────────────────── */}
      <section id="restoration" className="border-b border-rule bg-paper-2/55">
        <Container className="py-20 sm:py-28">
          <Reveal className="mb-14 grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <Kicker>Before anything is repaired</Kicker>
              <h2 className="mt-6 text-balance font-display text-[clamp(2.6rem,5.4vw,4.6rem)] leading-[0.98] tracking-[-0.02em]">
                Reading the damage.
              </h2>
            </div>
            <p className="self-end text-[17px] leading-[1.7] text-graphite-soft lg:col-span-5 lg:col-start-8">
              Every photograph is examined first, and only the steps it needs are run. A clean scan is not
              over-processed and a colour photo is never recoloured. This is what we look for on a typical studio
              portrait.
            </p>
          </Reveal>
          <Reveal>
            <Specimen
              image={plate4}
              alt="A cracked and faded studio portrait of a young woman, with numbered markers on the damage"
              notes={NOTES}
            />
          </Reveal>

          <Reveal className="mt-20">
            <div className="flex items-end justify-between border-b border-graphite pb-3">
              <h3 className="font-display text-3xl">From the same shoebox</h3>
              <span className="font-mono text-[10.5px] uppercase tracking-[0.14em] text-graphite-faint">
                Plates 03–05
              </span>
            </div>
            <div className="mt-8 grid grid-cols-3 gap-4 sm:gap-8">
              {[
                [plate1, "Hairline cracks", "-1.5deg"],
                [plate2, "Spotting and a fold", "1deg"],
                [plate3, "Torn emulsion", "-0.6deg"],
              ].map(([img, label, rot], i) => (
                <figure key={label as string}>
                  <div className="print-frame" style={{ transform: `rotate(${rot})` }}>
                    <Image
                      src={img as typeof plate1}
                      alt={`An old portrait with ${(label as string).toLowerCase()}`}
                      sizes="(max-width: 640px) 30vw, 340px"
                      className="aspect-[4/5] w-full object-cover"
                    />
                  </div>
                  <figcaption className="mt-4 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between">
                    <span className="font-display text-lg leading-tight sm:text-xl">{label as string}</span>
                    <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-graphite-faint">
                      Plate {String(i + 3).padStart(2, "0")}
                    </span>
                  </figcaption>
                </figure>
              ))}
            </div>
          </Reveal>
        </Container>
      </section>

      {/* ───────────────────────── Two rooms ───────────────────────── */}
      <section id="lab" aria-labelledby="rooms" className="border-b border-rule">
        <Container className="pb-12 pt-20 sm:pt-28">
          <Reveal>
            <h2
              id="rooms"
              className="font-display text-[clamp(3rem,7.2vw,6.6rem)] leading-[0.92] tracking-[-0.03em]"
            >
              Two rooms. <em className="text-oxblood">One of them is free.</em>
            </h2>
          </Reveal>
        </Container>
        <div className="grid lg:grid-cols-2">
          <Reveal className="border-t border-rule px-5 py-14 sm:px-8 lg:py-20 lg:pl-[max(2rem,calc((100vw-1240px)/2+2rem))] lg:pr-16">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-graphite-faint">
              Room one · free · on your device
            </p>
            <h3 className="mt-5 font-display text-5xl leading-none sm:text-6xl">The Lab</h3>
            <p className="mt-6 max-w-md text-[17px] leading-[1.7] text-graphite-soft">
              For fading, yellowing and a bad scan. Open a photograph and fix it in seconds, with a before-and-after
              you can drag. It never leaves your computer or phone.
            </p>
            <ul className="mt-8 max-w-md divide-y divide-rule border-y border-rule text-[15.5px]">
              {[
                ["Auto-fix", "full range of light and dark"],
                ["Colour cast", "yellow and green drift removed"],
                ["Shadows, warmth, tone", "black & white, sepia, cool"],
                ["Crop, rotate, export", "JPG, PNG or WebP"],
              ].map(([a, b]) => (
                <li key={a} className="flex items-baseline justify-between gap-4 py-3">
                  <span>{a}</span>
                  <span className="text-right text-sm text-graphite-faint">{b}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/photo-lab"
              className="mt-10 inline-block bg-graphite px-7 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-oxblood"
            >
              Open the Lab
            </Link>
          </Reveal>

          <Reveal className="bg-darkroom px-5 py-14 text-paper sm:px-8 lg:py-20 lg:pl-16 lg:pr-[max(2rem,calc((100vw-1240px)/2+2rem))]">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-paper/65">
              Room two · AI · on our servers
            </p>
            <h3 className="mt-5 font-display text-5xl leading-none sm:text-6xl">The Studio</h3>
            <p className="mt-6 max-w-md text-[17px] leading-[1.7] text-paper/70">
              For what sliders can&rsquo;t touch. A chain of restoration models repairs cracks, tears and lifted
              emulsion, rebuilds faces at high fidelity, and colours black-and-white prints when you want it.
            </p>
            <ul className="mt-8 max-w-md divide-y divide-paper/15 border-y border-paper/15 text-[15.5px]">
              {[
                ["Damage repair", "cracks, creases, tears"],
                ["Faces", "rebuilt, still recognisable"],
                ["Colour", "only where it is missing"],
                ["Usually ready in", "one to three minutes"],
              ].map(([a, b]) => (
                <li key={a} className="flex items-baseline justify-between gap-4 py-3">
                  <span>{a}</span>
                  <span className="text-right text-sm text-paper/65">{b}</span>
                </li>
              ))}
            </ul>
            <Link
              href="/register"
              className="mt-10 inline-block bg-paper px-7 py-3.5 text-sm font-semibold text-graphite transition-colors hover:bg-white"
            >
              Restore {FREE_SIGNUP_CREDITS} photos free
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ───────────────────────── How it goes ───────────────────────── */}
      <section id="how-it-works" className="border-b border-rule">
        <Container className="py-20 sm:py-28">
          <Reveal className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <Kicker>How it goes</Kicker>
              <h2 className="mt-6 text-balance font-display text-[clamp(2.6rem,5.4vw,4.6rem)] leading-[0.98] tracking-[-0.02em]">
                From the shoebox to the frame.
              </h2>
            </div>
          </Reveal>
          <ol className="mt-16 grid list-none gap-12 md:grid-cols-3 md:gap-0">
            {[
              ["Scan it, or photograph it", "Lay the print flat in even daylight and take a sharp photo, or scan it at 600 DPI with auto-enhance switched off."],
              ["Fix what you can, free", "Open it in the Lab. If fading was the only problem, download it and you\u2019re done."],
              ["Send the rest to the Studio", `Cracked, torn or blurred? Restore ${FREE_SIGNUP_CREDITS} free with an account; buy a pack for clean, unwatermarked files.`],
            ].map(([t, d], i) => (
              <li key={t} className="border-t border-graphite pt-5 md:pr-10">
              <Reveal delay={i * 110}>
                <span className="font-mono text-xs uppercase tracking-[0.16em] text-oxblood">
                  Step {String(i + 1).padStart(2, "0")}
                </span>
                <h3 className="mt-6 font-display text-[2rem] leading-[1.05]">{t}</h3>
                <p className="mt-3 max-w-sm text-[15.5px] leading-[1.7] text-graphite-soft">{d}</p>
              </Reveal>
              </li>
            ))}
          </ol>
        </Container>
      </section>

      {/* ───────────────────────── Prices ───────────────────────── */}
      <section id="pricing" className="border-b border-rule bg-paper-2/55">
        <Container className="py-20 sm:py-28">
          <Reveal className="mb-14 text-center">
            <Kicker className="justify-center">Prices</Kicker>
            <h2 className="mx-auto mt-6 max-w-3xl text-balance font-display text-[clamp(2.6rem,5.4vw,4.6rem)] leading-[0.98] tracking-[-0.02em]">
              Pay per photograph. <em className="text-oxblood">Never per month.</em>
            </h2>
          </Reveal>
          <Reveal>
            <Tariff />
          </Reveal>
          <p className="mx-auto mt-8 max-w-xl text-center text-sm leading-relaxed text-graphite-soft">
            Credits never expire. A restoration that fails gives its credit back. Payments are handled by Razorpay;
            we never see your card.
          </p>
        </Container>
      </section>

      {/* ───────────────────────── FAQ ───────────────────────── */}
      <section id="faq" className="border-b border-rule">
        <Container className="grid gap-12 py-20 sm:py-28 lg:grid-cols-12">
          <Reveal className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">
              <Kicker>Questions</Kicker>
              <h2 className="mt-6 font-display text-[clamp(2.6rem,4.4vw,3.8rem)] leading-[0.98] tracking-[-0.02em]">
                Before you begin.
              </h2>
              <p className="mt-6 text-[16px] leading-[1.7] text-graphite-soft">
                Something not covered here?{" "}
                <Link href="/contact" className="text-graphite underline underline-offset-4 hover:text-oxblood">
                  Write to us
                </Link>
                . A person answers.
              </p>
            </div>
          </Reveal>
          <div className="lg:col-span-8">
            <FaqList items={faqs} />
          </div>
        </Container>
      </section>

      {/* ───────────────────────── Close ───────────────────────── */}
      <section>
        <Container className="py-20 sm:py-28">
          <Reveal className="relative border border-dashed border-graphite/40 px-6 py-16 text-center sm:px-12 sm:py-24">
            <p className="font-mono text-[10.5px] uppercase tracking-[0.2em] text-graphite-faint">Last thing</p>
            <h2 className="mx-auto mt-6 max-w-4xl font-display text-[clamp(2.8rem,6.6vw,6rem)] leading-[0.95] tracking-[-0.03em]">
              Go and find the shoebox.
              <br />
              <em className="text-oxblood">We&rsquo;ll be here.</em>
            </h2>
            <p className="mx-auto mt-7 max-w-md text-[16px] leading-[1.7] text-graphite-soft">
              Drop a photograph anywhere on this page to open it in the Lab, or start with the AI.
            </p>
            <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
              <Link
                href="/photo-lab"
                className="w-full bg-graphite px-8 py-4 text-[15px] font-semibold text-paper transition-colors hover:bg-oxblood sm:w-auto"
              >
                Open the free Photo Lab
              </Link>
              <Link
                href="/register"
                className="w-full border border-graphite px-8 py-4 text-[15px] font-semibold transition-colors hover:bg-graphite hover:text-paper sm:w-auto"
              >
                Restore {FREE_SIGNUP_CREDITS} photos free
              </Link>
            </div>
          </Reveal>
        </Container>
      </section>
    </>
  );
}
