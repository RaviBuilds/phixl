import img1 from "@/public/img1.jpg";
import img2 from "@/public/img2.jpg";
import Eyebrow from "@/components/ui/Eyebrow";
import AmbientGlow from "@/components/ui/AmbientGlow";
import CompareSlider from "@/components/CompareSlider";
import FreeRestore from "@/components/FreeRestore";
import { getPublicAnonLimits } from "@/lib/anon/config";

interface HeroProps {
  isAuthenticated: boolean;
}

/**
 * Hero — the product, not a pitch. Copy is deliberately short so the uploader
 * is the first thing a visitor can act on, and the real before/after pair sits
 * beside it as proof rather than decoration.
 *
 * Server component: the limits and the Turnstile site key are read on the
 * server, so the client bundle only carries the uploader itself.
 */
export default function Hero({ isAuthenticated }: HeroProps): React.ReactElement {
  const limits = getPublicAnonLimits();
  const turnstileSiteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY ?? null;

  const trustPoints = [
    "No account needed to try",
    `${limits.freeLimit} free restoration`,
    "Never used to train AI models",
  ];

  return (
    <section className="relative w-full overflow-hidden px-6 pb-20 pt-16 md:pb-24 md:pt-20">
      <AmbientGlow className="right-[-8rem] top-[-6rem] h-[34rem] w-[34rem] opacity-60" />

      <div className="mx-auto grid w-full max-w-7xl items-start gap-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.85fr)] lg:gap-16">
        {/* LEFT: positioning + the actual product */}
        <div className="flex flex-col">
          <Eyebrow>AI Photo Restoration</Eyebrow>

          <h1 className="mt-6 text-balance text-4xl font-semibold leading-[1.05] tracking-tight text-ink sm:text-5xl lg:text-[3.9rem]">
            Restore old photos{" "}
            <span className="text-gradient-brand">with AI</span>
          </h1>

          <p className="mt-5 max-w-xl text-lg leading-relaxed text-neutral-200">
            Repair scratches, fading, blur and damage. Upload one photo and
            Phixl returns a natural-looking restoration, usually in one to three
            minutes.
          </p>

          <div className="mt-8">
            <FreeRestore
              limits={limits}
              turnstileSiteKey={turnstileSiteKey}
              isAuthenticated={isAuthenticated}
            />
          </div>

          <ul className="mt-7 flex flex-wrap gap-x-6 gap-y-3">
            {trustPoints.map((point) => (
              <li
                key={point}
                className="flex items-center gap-2 text-sm font-medium text-ink-subtle"
              >
                <svg
                  viewBox="0 0 20 20"
                  aria-hidden="true"
                  className="h-4 w-4 text-emerald-400"
                  fill="currentColor"
                >
                  <path
                    fillRule="evenodd"
                    d="M16.7 5.3a1 1 0 0 1 0 1.4l-7.5 7.5a1 1 0 0 1-1.4 0L3.3 9.7a1 1 0 0 1 1.4-1.4l3.8 3.8 6.8-6.8a1 1 0 0 1 1.4 0Z"
                    clipRule="evenodd"
                  />
                </svg>
                {point}
              </li>
            ))}
          </ul>
        </div>

        {/* RIGHT: real result, interactive */}
        <div className="relative">
          <CompareSlider
            before={img1}
            after={img2}
            beforeAlt="Faded, grainy black and white photo of a toddler before AI restoration"
            afterAlt="The same photo of a toddler after Phixl AI restoration, with colour and facial detail recovered"
            aspectClassName="aspect-square"
            priority
            sizes="(max-width: 1024px) 100vw, 560px"
            beforeLabel="Original"
            afterLabel="Restored"
          />
          <figcaption className="mt-3 text-xs leading-relaxed text-ink-subtle">
            A real Phixl restoration: faded monochrome recovered to colour with
            sharper facial detail. Drag the handle to compare.
          </figcaption>
        </div>
      </div>
    </section>
  );
}
