import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";
import GlassCard from "@/components/ui/GlassCard";

interface Step {
  value: number;
  title: string;
  description: string;
}

/**
 * HowItWorks — the actual sequence the server performs, in plain language.
 * Kept as a server component (no client JavaScript) after dropping the
 * carousel that previously shipped a slider library to every visitor.
 */
const steps: Step[] = [
  {
    value: 1,
    title: "Upload a scan or photo of the print",
    description:
      "A phone picture works. Your physical original stays with you — Phixl only ever sees the digital copy you upload.",
  },
  {
    value: 2,
    title: "Phixl inspects the image and picks the steps",
    description:
      "It measures colour, tone and resolution, then runs damage repair, facial detail enhancement, and colourisation only where they apply.",
  },
  {
    value: 3,
    title: "Review the result side by side, then download",
    description:
      "Compare the restoration against your original with the slider and download the full-resolution image.",
  },
];

export default function HowItWorks(): React.ReactElement {
  return (
    <Section id="how-it-works" size="default">
      <SectionHeading
        eyebrow="How It Works"
        title="Three steps, one upload"
        subtitle="Everything runs server-side. There is nothing to install and no editing to learn."
        className="mb-14"
      />

      <ol className="grid grid-cols-1 gap-5 md:grid-cols-3">
        {steps.map((step) => (
          <li key={step.value}>
            <GlassCard interactive className="h-full p-7">
              <span className="mb-5 flex h-10 w-10 items-center justify-center rounded-full border border-brand-pink/30 bg-brand-pink/10 text-sm font-semibold text-brand-rose">
                {step.value}
              </span>
              <h3 className="text-lg font-semibold tracking-tight text-ink">
                {step.title}
              </h3>
              <p className="mt-2.5 text-sm leading-relaxed text-neutral-200">
                {step.description}
              </p>
            </GlassCard>
          </li>
        ))}
      </ol>

      <p className="mt-10 text-center text-sm text-ink-subtle">
        Most restorations finish in one to three minutes. Heavily damaged scans
        can take longer.
      </p>
    </Section>
  );
}
