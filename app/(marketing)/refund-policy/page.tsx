import type { Metadata } from "next";
import Link from "next/link";
import LegalPage from "@/components/marketing/LegalPage";

export const metadata: Metadata = {
  title: "Refund & Cancellation Policy",
  description: "When credits are returned or refunded, and how to ask for a review of a Phixl AI charge.",
  alternates: { canonical: "/refund-policy" },
};

export default function RefundPolicyPage() {
  return (
    <LegalPage
      title="Refund & Cancellation Policy"
      updated="December 2026"
      sections={[
        {
          title: "General policy",
          body: (
            <p>
              Phixl AI sells digital credits for AI photo restoration. Restorations use paid GPU processing the moment
              they start, so <strong>purchases of credits are final and non-refundable</strong>. By buying credits you
              agree that the service begins immediately, and that the right of withdrawal does not apply once a
              restoration has been started. This does not affect any rights you have under law that cannot be waived.
            </p>
          ),
        },
        {
          title: "Failed restorations are returned automatically",
          body: (
            <p>
              A credit is reserved when a restoration starts. If it fails, or does not finish, the credit is returned to
              your balance automatically. You do not need to contact us. Credits you have not used remain in your
              account and do not expire.
            </p>
          ),
        },
        {
          title: "When we will refund or reinstate credits manually",
          body: (
            <>
              <p>Contact us within <strong>7 days</strong> if:</p>
              <ul>
                <li>You paid, but the credits did not appear in your account.</li>
                <li>You were charged more than once for the same purchase.</li>
                <li>A restoration used a credit but no image was delivered, and the credit was not returned.</li>
              </ul>
              <p>
                We do not refund or reinstate credits because you are unhappy with the look of an AI result. Results vary
                with the quality of the original.
              </p>
            </>
          ),
        },
        {
          title: "How to ask for a review",
          body: (
            <>
              <p>
                Email <a href="mailto:support@phixl.online">support@phixl.online</a> and include:
              </p>
              <ul>
                <li>The email address on your account.</li>
                <li>The date and time of the payment or restoration.</li>
                <li>A short description of what happened.</li>
              </ul>
              <p>
                We check the payment and job records and, where we confirm a fault on our side, restore your credits or
                refund the payment within 2–3 business days.
              </p>
            </>
          ),
        },
        {
          title: "Chargebacks",
          body: (
            <p>
              Please contact us before filing a dispute with your bank; most problems can be fixed faster that way. Where
              a chargeback is filed without contacting us first, the account may be suspended while we investigate.
              Questions? <Link href="/contact">Contact us</Link>.
            </p>
          ),
        },
      ]}
    />
  );
}
