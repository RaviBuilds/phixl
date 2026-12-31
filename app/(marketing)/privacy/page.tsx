import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/marketing/LegalPage";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description:
    "How Phixl AI handles your photos and data: what stays on your device, what is stored, who processes it, and how long we keep it.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy Policy"
      updated="December 2026"
      intro="This page explains what happens to your photographs and your data when you use Phixl AI. We have tried to describe what the service actually does, in plain language."
      sections={[
        {
          title: "The free Photo Lab",
          body: (
            <p>
              The Photo Lab runs entirely in your browser. The photo you open is processed on your own device and is
              <strong> not uploaded</strong> to Phixl or to anyone else. If you move a photo from the Lab to the sign-up
              page, it is held temporarily in your browser&rsquo;s own storage (IndexedDB) so it can be picked up after
              you sign in. It is removed once it has been used, or after two hours.
            </p>
          ),
        },
        {
          title: "AI restoration: what we collect and why",
          body: (
            <>
              <p>When you create an account and use AI restoration we process:</p>
              <ul>
                <li>Your name and email address, to run your account (via Supabase Auth, including Google sign-in if you choose it).</li>
                <li>The photo you upload, to restore it.</li>
                <li>The restored image, so you can download it from your gallery.</li>
                <li>Records of your credits, restorations and purchases (order and payment identifiers, amounts), to operate the service and meet accounting obligations.</li>
              </ul>
            </>
          ),
        },
        {
          title: "How long we keep your photos",
          body: (
            <ul>
              <li>
                <strong>Original uploads</strong> are deleted automatically as soon as a restoration finishes or fails.
                An upload that is never processed is removed within about 24 hours.
              </li>
              <li>
                <strong>Restored images</strong> stay in your gallery until you delete them. Deleting one removes the file
                and its record.
              </li>
              <li>
                <strong>Account data</strong> is kept while your account exists. To have your account and stored images
                deleted, <Link href="/contact">contact us</Link>.
              </li>
              <li>
                <strong>Payment records</strong> are kept for as long as accounting and tax rules require.
              </li>
            </ul>
          ),
        },
        {
          title: "AI training and sale of data",
          body: (
            <p>
              We do not use your photos to train AI models, and we do not sell your photos or personal information.
            </p>
          ),
        },
        {
          title: "Who else handles data",
          body: (
            <>
              <p>We use these providers to run the service. Each handles data under its own terms:</p>
              <ul>
                <li><strong>Supabase</strong>: database, sign-in and file storage.</li>
                <li><strong>Replicate</strong>: runs the AI models. Your upload is sent to it for processing, and it applies its own retention to inputs and outputs.</li>
                <li><strong>Razorpay</strong>: payments. Card details go to Razorpay and never reach our servers.</li>
                <li><strong>Vercel</strong>: hosting.</li>
                <li><strong>Google Analytics</strong>: anonymous usage statistics, only if you accept analytics.</li>
                <li><strong>Web3Forms / hCaptcha</strong>: the contact form and its spam check.</li>
              </ul>
            </>
          ),
        },
        {
          title: "Cookies and analytics",
          body: (
            <p>
              We use essential cookies to keep you signed in. Analytics cookies are set <strong>only if you click
              &ldquo;Accept&rdquo;</strong> on the banner; until then no analytics script loads. Photos, file names and
              image content are never sent to analytics. Clear your browser&rsquo;s site data to change your choice.
            </p>
          ),
        },
        {
          id: "ccpa",
          title: "Your rights, including California residents",
          body: (
            <p>
              Depending on where you live, you may have the right to access, correct, export or delete your personal
              data, and to object to certain processing. We do not sell or share personal information for advertising.
              To exercise any of these rights, email{" "}
              <a href="mailto:support@phixl.online">support@phixl.online</a> from the address on your account.
            </p>
          ),
        },
        {
          title: "Your photos and others' rights",
          body: (
            <p>
              Please upload only photographs you have the right to use. Photos of people can be sensitive; do not upload
              images of others in ways that would harm or mislead them. See our <Link href="/terms">terms</Link>.
            </p>
          ),
        },
        {
          title: "Contact",
          body: (
            <p>
              Phixl AI is operated by Ravindra Kamble, Telangana, India. Questions about this policy:{" "}
              <a href="mailto:support@phixl.online">support@phixl.online</a>.
            </p>
          ),
        },
      ]}
    />
  );
}
