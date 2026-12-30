import img1 from "@/public/img1.jpg";
import img2 from "@/public/img2.jpg";
import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";
import AmbientGlow from "@/components/ui/AmbientGlow";
import CompareSlider from "@/components/CompareSlider";

/**
 * CompareShowcase — the restoration itself, at size. One genuine before/after
 * pair shown large beats a wall of thumbnails, and it is the only pair we can
 * honestly present as a Phixl result.
 */
export default function CompareShowcase(): React.ReactElement {
  return (
    <Section id="before-after" size="default" className="py-20 md:py-28">
      <AmbientGlow className="inset-x-0 top-10 mx-auto h-72 w-72 opacity-40" />

      <SectionHeading
        eyebrow="Before & After"
        title="See exactly what changes"
        subtitle="Drag the handle to move between the original scan and the restored image. Detail is rebuilt; the person stays the same."
        className="mb-12"
      />

      <div className="mx-auto max-w-3xl">
        <CompareSlider
          before={img1}
          after={img2}
          beforeAlt="Grainy, colourless original scan of a child's photograph"
          afterAlt="Phixl restoration of the same photograph with natural colour and recovered detail"
          aspectClassName="aspect-[4/3] sm:aspect-[16/11]"
          sizes="(max-width: 768px) 100vw, 768px"
        />

        <dl className="mt-8 grid grid-cols-1 gap-6 sm:grid-cols-3">
          {[
            {
              term: "Grain and noise",
              detail: "Heavy film grain smoothed without flattening skin texture.",
            },
            {
              term: "Facial detail",
              detail: "Eyes, mouth and hairline reconstructed at high fidelity.",
            },
            {
              term: "Colour",
              detail: "Monochrome originals are colourised; colour photos are left alone.",
            },
          ].map((item) => (
            <div key={item.term}>
              <dt className="text-sm font-semibold text-ink">{item.term}</dt>
              <dd className="mt-1.5 text-sm leading-relaxed text-ink-subtle">
                {item.detail}
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
