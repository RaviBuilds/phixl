import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";
import GlassCard from "@/components/ui/GlassCard";

interface Capability {
  title: string;
  description: string;
  icon: React.ReactElement;
}

/**
 * Restores — the four things the pipeline genuinely does, each mapped to a real
 * stage: damage repair (Bringing Old Photos Back to Life), face/detail
 * enhancement (CodeFormer at fidelity 0.8), and colourisation (DDColor), which
 * only runs when the original has no real colour.
 */
const capabilities: Capability[] = [
  {
    title: "Remove scratches",
    description:
      "Creases, cracks, paper tears and surface scratches are repaired first, before any face work begins.",
    icon: (
      <path d="M4 20 14 6m-6 14 8-11m-3 11 5-7M5 5l2 2m10 10 2 2" />
    ),
  },
  {
    title: "Restore faded photos",
    description:
      "Washed-out, low-contrast scans get their tonal range back, so shadows and highlights read properly again.",
    icon: (
      <>
        <circle cx="12" cy="12" r="4" />
        <path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
      </>
    ),
  },
  {
    title: "Enhance facial detail",
    description:
      "Faces are rebuilt at high fidelity, which is tuned to preserve the original features, age and skin texture rather than invent a new face.",
    icon: (
      <>
        <circle cx="12" cy="9" r="3.2" />
        <path d="M5.5 20a6.8 6.8 0 0 1 13 0" />
        <circle cx="12" cy="12" r="9.2" />
      </>
    ),
  },
  {
    title: "Restore natural colour",
    description:
      "Black-and-white and sepia originals are colourised with plausible, natural tones. Photos that already have colour are left untouched.",
    icon: (
      <>
        <path d="M12 3a9 9 0 1 0 0 18c1.4 0 2-.9 2-1.8 0-1.6-1.6-1.9-1.6-3 0-.9.7-1.6 1.7-1.6h1.4A4.5 4.5 0 0 0 21 10.1C21 6.2 17 3 12 3Z" />
        <circle cx="8.2" cy="9.6" r="1" />
        <circle cx="12" cy="7.6" r="1" />
      </>
    ),
  },
];

export default function Restores(): React.ReactElement {
  return (
    <Section id="features" size="default">
      <SectionHeading
        eyebrow="What Phixl Restores"
        title="Built for damaged family photographs"
        subtitle="Phixl inspects each upload and runs only the steps it needs, so a colour photo is never recolourised and an undamaged scan is not over-processed."
        className="mb-14"
      />

      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
        {capabilities.map((capability) => (
          <GlassCard key={capability.title} interactive className="p-7">
            <span className="mb-5 flex h-11 w-11 items-center justify-center rounded-xl border border-brand-pink/25 bg-brand-pink/10">
              <svg
                viewBox="0 0 24 24"
                aria-hidden="true"
                className="h-5 w-5 text-brand-rose"
                fill="none"
                stroke="currentColor"
                strokeWidth={1.6}
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                {capability.icon}
              </svg>
            </span>
            <h3 className="text-lg font-semibold tracking-tight text-ink">
              {capability.title}
            </h3>
            <p className="mt-2.5 leading-relaxed text-neutral-200">
              {capability.description}
            </p>
          </GlassCard>
        ))}
      </div>
    </Section>
  );
}
