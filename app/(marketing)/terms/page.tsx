import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/marketing/LegalPage";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using Phixl AI's photo tools and AI photo restoration service.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return (
    <LegalPage
      title="Terms of Service"
      updated="December 2026"
      sections={[
        {
          title: "Who we are, and accepting these terms",
          body: (
            <p>
              Phixl AI is developed and operated by Ravindra Kamble, based in Telangana, India. By using Phixl AI you
              agree to these terms. If you do not agree, please do not use the service.
            </p>
          ),
        },
        {
          title: "What the service is",
          body: (
            <p>
              Phixl AI offers a free, in-browser Photo Lab and a paid AI restoration service that repairs damage,
              rebuilds facial detail and can colourise photographs. AI output is a reconstruction. Fine detail is an
              informed approximation, and results vary with the quality of the original. You are responsible for
              checking a result before relying on it.
            </p>
          ),
        },
        {
          title: "Credits, free restorations and watermarks",
          body: (
            <ul>
              <li>One credit pays for one AI restoration.</li>
              <li>New accounts may receive free credits. Results made with free credits carry a Phixl watermark; results made with purchased credits do not.</li>
              <li>A credit is reserved when a restoration starts. If the restoration fails or times out, the credit is returned automatically.</li>
              <li>Credits do not expire, have no cash value and cannot be transferred.</li>
            </ul>
          ),
        },
        {
          title: "Refunds and cancellation",
          body: (
            <p>
              Because digital credits are used immediately and processing costs are incurred at once, purchases are
              final and non-refundable once credits are added to your account. If you were charged and did not receive
              what you paid for, see the <Link href="/refund-policy">Refund &amp; Cancellation Policy</Link>.
            </p>
          ),
        },
        {
          title: "Pricing and international payments",
          body: (
            <p>
              Prices are shown in US dollars. Payments are processed by Razorpay. Your bank or card issuer may charge
              international transaction fees or apply its own exchange rate, which are your responsibility. Prices may
              change; the price you see at checkout is the price you pay.
            </p>
          ),
        },
        {
          title: "Your uploads and acceptable use",
          body: (
            <>
              <p>
                You keep all rights to the photographs you upload. You give us permission to process them solely to
                provide the service to you. You agree not to use Phixl AI to:
              </p>
              <ul>
                <li>Upload illegal, sexually explicit, or exploitative material, or any image of a minor in a sexual context.</li>
                <li>Create deepfakes, non-consensual imagery, or content intended to mislead or harass.</li>
                <li>Upload material you do not own or have permission to modify.</li>
                <li>Attempt to bypass limits, credits or watermarks, or to probe or disrupt the service.</li>
              </ul>
              <p>Violations may lead to account termination without a refund.</p>
            </>
          ),
        },
        {
          title: "Availability and liability",
          body: (
            <p>
              The service is provided &ldquo;as is&rdquo;. We work to keep it available but do not guarantee
              uninterrupted operation or any particular result. To the extent the law allows, our liability for any
              claim is limited to the amount you paid for credits in the three months before the claim. Nothing here
              limits rights you have under law that cannot be excluded.
            </p>
          ),
        },
        {
          title: "Privacy and contact",
          body: (
            <p>
              How we handle data is described in the <Link href="/privacy">Privacy Policy</Link>. Questions:{" "}
              <a href="mailto:support@phixl.online">support@phixl.online</a>.
            </p>
          ),
        },
      ]}
    />
  );
}
