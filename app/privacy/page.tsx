import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Phixl AI handles your photos: what is stored, what is not, and why we never use your images to train AI models.",
};

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#0a0a0a] text-gray-300 py-20 px-6">
      <div className="max-w-3xl mx-auto">
        <h1 className="text-4xl font-bold text-white mb-8">Privacy Policy</h1>
        <p className="mb-8 text-gray-400">Last updated: April 2026</p>

        <div className="space-y-8">
          <section>
            <h2 className="text-2xl font-semibold text-white mb-4">
              1. Data Collection & Purpose
            </h2>
            <p className="leading-relaxed">
              When you use Phixl AI, we collect essential data required to
              provide our service: your email address (via Google OAuth) for
              account authentication, billing identifiers, and the specific
              photos you upload for restoration. We do not collect or track
              unnecessary personal data.
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-4">
              2. Image Processing, Storage & AI Training
            </h2>
            <p className="leading-relaxed">
              Restoration runs on our servers and through our AI processing
              partner, Replicate. Images are re-encoded during processing, which
              strips embedded metadata such as EXIF and GPS data.
            </p>
            <p className="leading-relaxed mt-4">
              <strong>Free restorations (no account):</strong> your uploaded
              photo is processed in memory and passed directly to our AI
              partner. It is not written to Phixl storage. The finished
              restoration is stored so that you can download it.
            </p>
            <p className="leading-relaxed mt-4">
              <strong>Signed-in accounts:</strong> your uploads and your
              restored images are stored on our Supabase infrastructure so they
              remain available in your gallery. You can delete a restored image
              from your gallery at any time, which removes both the file and its
              record. To have the original uploads associated with your account
              deleted as well, contact us and we will remove them.
            </p>
            <p className="leading-relaxed mt-4">
              <strong>
                We do not use your photos to train AI models and we do not sell
                them.
              </strong>
            </p>
          </section>

          <section>
            <h2 className="text-2xl font-semibold text-white mb-4">
              3. Payment Information & Third Parties
            </h2>
            <p className="leading-relaxed">
              All financial transactions are handled securely through our
              PCI-compliant payment processor, <strong>Razorpay</strong>. Phixl
              AI does not directly collect, process, or store your credit card
              numbers, bank details, or sensitive financial information on our
              servers.
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
