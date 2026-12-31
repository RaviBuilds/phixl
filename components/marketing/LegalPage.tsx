import Container from "@/components/site/Container";
import Kicker from "@/components/marketing/Kicker";

export interface LegalSection {
  id?: string;
  title: string;
  body: React.ReactNode;
}

/** Shared frame for the policy pages: readable measure, numbered sections. */
export default function LegalPage({
  title,
  updated,
  intro,
  sections,
}: {
  title: string;
  updated: string;
  intro?: React.ReactNode;
  sections: LegalSection[];
}) {
  return (
    <Container className="py-14 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <Kicker>Legal</Kicker>
        <h1 className="mt-6 font-display text-[clamp(2.6rem,6vw,4.4rem)] leading-[1] tracking-[-0.02em]">{title}</h1>
        <p className="mt-4 font-mono text-[11px] uppercase tracking-[0.14em] text-graphite-faint">
          Last updated {updated}
        </p>
        {intro && <p className="mt-8 text-[17px] leading-[1.75] text-graphite-soft">{intro}</p>}

        <div className="mt-12 border-t border-graphite/80">
          {sections.map((s, i) => (
            <section key={s.title} id={s.id} className="scroll-mt-24 border-b border-rule py-8">
              <h2 className="font-display text-[1.9rem] leading-tight">
                <span className="mr-3 font-mono text-xs text-oxblood">{String(i + 1).padStart(2, "0")}</span>
                {s.title}
              </h2>
              <div className="mt-4 space-y-4 text-[16px] leading-[1.75] text-graphite-soft [&_a]:text-graphite [&_a]:underline [&_a]:underline-offset-4 hover:[&_a]:text-oxblood [&_li]:pl-1 [&_strong]:font-semibold [&_strong]:text-graphite [&_ul]:list-disc [&_ul]:space-y-2 [&_ul]:pl-6">
                {s.body}
              </div>
            </section>
          ))}
        </div>
      </div>
    </Container>
  );
}
