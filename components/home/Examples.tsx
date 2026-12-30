import Image, { type StaticImageData } from "next/image";
import oldImg1 from "@/public/old-img1.jpg";
import oldImg2 from "@/public/old-img2.jpg";
import oldImg3 from "@/public/old-img3.jpg";
import oldImg4 from "@/public/old-img4.jpg";
import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";

interface Sample {
  image: StaticImageData;
  alt: string;
  damage: string;
}

/**
 * Examples — real scans, described for what they actually are.
 *
 * We hold exactly one complete before/after pair (shown full size in the
 * comparison section). These four are unrestored originals, so they are
 * presented as damage types rather than dressed up as results. No invented
 * outputs, no stock "after" images.
 */
const samples: Sample[] = [
  {
    image: oldImg3,
    alt: "Sepia portrait of a young boy with deep creases and cracks across the print",
    damage: "Deep creases and cracks",
  },
  {
    image: oldImg1,
    alt: "Faded sepia studio portrait of a young woman with surface scratches",
    damage: "Fading and surface scratches",
  },
  {
    image: oldImg4,
    alt: "Heavily crazed photograph of a woman with a web of fine cracks across the emulsion",
    damage: "Crazed, flaking emulsion",
  },
  {
    image: oldImg2,
    alt: "Vintage portrait with a torn edge, white scuffs and loss of contrast",
    damage: "Torn edges and lost contrast",
  },
];

export default function Examples(): React.ReactElement {
  return (
    <Section id="examples" size="wide">
      <SectionHeading
        eyebrow="Real Scans"
        title="The damage Phixl is built for"
        subtitle="These are unrestored originals — the condition most family photographs arrive in. Upload one of your own to see what the pipeline does with it."
        className="mb-14"
      />

      <ul className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
        {samples.map((sample) => (
          <li key={sample.damage}>
            <figure>
              <div className="relative aspect-[4/5] w-full overflow-hidden rounded-xl border border-white/10 bg-surface-1">
                <Image
                  src={sample.image}
                  alt={sample.alt}
                  fill
                  placeholder="blur"
                  sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 300px"
                  className="object-cover"
                />
              </div>
              <figcaption className="mt-3 text-sm text-ink-subtle">
                {sample.damage}
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </Section>
  );
}
