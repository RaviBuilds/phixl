import Link from "next/link";
import Section from "@/components/ui/Section";
import SectionHeading from "@/components/ui/SectionHeading";
import GlassCard from "@/components/ui/GlassCard";

interface TrustItem {
  title: string;
  description: string;
}

/**
 * Privacy — written to match what the code actually does, nothing more.
 *
 *  * Free anonymous runs hand the sanitised upload to the model provider as an
 *    in-memory data URI; it is never written to Phixl storage (lib/anon/runJob).
 *  * The finished image IS stored, because provider links are short-lived and
 *    the visitor needs something to download.
 *  * Signed-in uploads and results are stored against the account; restored
 *    images can be deleted from the gallery (actions/deleteImageAction).
 *
 * Deliberately absent: "never stored", "auto-deleted", "bank-level" and any
 * other claim the implementation does not guarantee.
 */
const items: TrustItem[] = [
  {
    title: "Free restorations don't keep your original",
    description:
      "When you restore without an account, your photo is processed in memory and passed straight to our AI provider. It is not saved to Phixl storage. Only the finished restoration is kept, so you have something to download.",
  },
  {
    title: "Your photos are not used to train AI models",
    description:
      "We don't sell your images and we don't add them to any training set. Restoration runs on hosted models through our provider, Replicate.",
  },
  {
    title: "Accounts keep a gallery you control",
    description:
      "If you sign in, your uploads and restorations are stored against your account so you can come back to them, and you can delete restored images from your gallery whenever you like.",
  },
  {
    title: "Processing happens on our servers",
    description:
      "Uploads leave your device — that is how the models run. Metadata such as EXIF and GPS is stripped during processing, and our AI credentials never reach your browser.",
  },
];

export default function Privacy(): React.ReactElement {
  return (
    <Section id="privacy" size="default">
      <SectionHeading
        eyebrow="Privacy"
        title="What happens to your photo"
        subtitle="Plainly stated, and matched to how the product actually works."
        className="mb-14"
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        {items.map((item) => (
          <GlassCard key={item.title} className="p-7">
            <h3 className="text-base font-semibold tracking-tight text-ink">
              {item.title}
            </h3>
            <p className="mt-2.5 text-sm leading-relaxed text-neutral-200">
              {item.description}
            </p>
          </GlassCard>
        ))}
      </div>

      <p className="mt-8 text-sm leading-relaxed text-ink-subtle">
        Only upload photos you have the right to use. Phixl is for restoring and
        enhancing photographs — deepfakes, explicit material and impersonation
        are prohibited. Read the{" "}
        <Link
          href="/privacy"
          className="text-ink underline decoration-white/30 underline-offset-4 transition hover:decoration-white"
        >
          privacy policy
        </Link>{" "}
        and{" "}
        <Link
          href="/terms"
          className="text-ink underline decoration-white/30 underline-offset-4 transition hover:decoration-white"
        >
          terms
        </Link>
        .
      </p>
    </Section>
  );
}
