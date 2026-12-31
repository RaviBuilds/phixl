import type { Metadata } from "next";
import Script from "next/script";
import Container from "@/components/site/Container";
import Kicker from "@/components/marketing/Kicker";
import { SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Phixl AI for support, billing questions or feedback.",
  alternates: { canonical: "/contact" },
};

const field =
  "mt-2 w-full border border-graphite/30 bg-paper px-4 py-3 text-[16px] text-graphite placeholder:text-graphite-faint focus:border-graphite focus:outline-none";

export default function ContactPage() {
  return (
    <Container className="py-14 sm:py-20">
      <Kicker>Contact</Kicker>
      <h1 className="mt-6 max-w-3xl font-display text-[clamp(2.6rem,6vw,4.4rem)] leading-[1] tracking-[-0.02em]">
        Write to us.
      </h1>

      <div className="mt-12 grid gap-14 lg:grid-cols-12">
        <aside className="space-y-8 lg:col-span-4">
          <div className="border-t border-graphite/80 pt-5">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-graphite-faint">Email</h2>
            <a href="mailto:support@phixl.online" className="mt-3 block font-display text-2xl underline-offset-4 hover:text-oxblood hover:underline">
              support@phixl.online
            </a>
            <p className="mt-2 text-sm leading-relaxed text-graphite-soft">
              For billing, missing credits or a problem with a restoration, include the email on your account.
            </p>
          </div>
          <div className="border-t border-graphite/80 pt-5">
            <h2 className="font-mono text-[11px] uppercase tracking-[0.16em] text-graphite-faint">Based in</h2>
            <p className="mt-3 font-display text-2xl">Telangana, India</p>
            <p className="mt-2 text-sm text-graphite-soft">Serving customers worldwide.</p>
          </div>
        </aside>

        <form
          action="https://api.web3forms.com/submit"
          method="POST"
          className="space-y-6 border-t border-graphite/80 pt-8 lg:col-span-8"
        >
          {/* Web3Forms public access key: designed to be exposed in HTML. */}
          <input type="hidden" name="access_key" value="036afd26-0854-4206-820c-4f15d3bc90e4" />
          <input type="hidden" name="redirect" value={`${SITE_URL}/contact?success=true`} />

          <div className="grid gap-6 sm:grid-cols-2">
            <label className="block text-sm font-medium">
              Your name
              <input type="text" name="name" required autoComplete="name" className={field} />
            </label>
            <label className="block text-sm font-medium">
              Email address
              <input type="email" name="email" required autoComplete="email" className={field} />
            </label>
          </div>
          <label className="block text-sm font-medium">
            Message
            <textarea name="message" rows={6} required className={`${field} resize-y`} />
          </label>

          <div className="h-captcha" data-captcha="true" />

          <button
            type="submit"
            className="cursor-pointer bg-graphite px-8 py-3.5 text-sm font-semibold text-paper transition-colors hover:bg-oxblood"
          >
            Send message
          </button>
        </form>
      </div>

      <Script src="https://web3forms.com/client/script.js" strategy="lazyOnload" />
    </Container>
  );
}
