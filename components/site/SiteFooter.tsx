import Link from "next/link";
import Container from "@/components/site/Container";

const COLUMNS = [
  {
    title: "Product",
    links: [
      { label: "Photo Lab (free)", href: "/photo-lab" },
      { label: "AI restoration", href: "/#restoration" },
      { label: "Pricing", href: "/pricing" },
      { label: "Questions", href: "/#faq" },
    ],
  },
  {
    title: "Account",
    links: [
      { label: "Log in", href: "/login" },
      { label: "Create account", href: "/register" },
      { label: "Contact", href: "/contact" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Privacy", href: "/privacy" },
      { label: "Terms", href: "/terms" },
      { label: "Refunds", href: "/refund-policy" },
    ],
  },
];

export default function SiteFooter() {
  return (
    <footer className="overflow-hidden bg-darkroom text-paper">
      <Container className="grid gap-12 pb-10 pt-16 md:grid-cols-[1.5fr_repeat(3,1fr)]">
        <div>
          <p className="max-w-xs font-display text-[1.9rem] leading-[1.1]">
            Careful restoration for the photographs families keep.
          </p>
          <a
            href="mailto:support@phixl.online"
            className="mt-6 inline-block font-mono text-xs uppercase tracking-[0.14em] text-paper/60 underline-offset-4 hover:text-paper hover:underline"
          >
            support@phixl.online
          </a>
        </div>
        {COLUMNS.map((col) => (
          <nav key={col.title} aria-label={col.title}>
            <h2 className="font-mono text-[10.5px] uppercase tracking-[0.18em] text-paper/65">{col.title}</h2>
            <ul className="mt-5 flex flex-col gap-3">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-[15px] text-paper/85 transition-colors hover:text-white">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        ))}
      </Container>

      <Container>
        <div className="flex flex-col justify-between gap-2 border-t border-paper/15 py-6 text-xs text-paper/65 sm:flex-row">
          <p>© {new Date().getFullYear()} Phixl AI · Telangana, India</p>
          <p>Payments by Razorpay. Your photographs are never used to train AI models.</p>
        </div>
      </Container>

      {/* The wordmark, set large and cropped by the page edge. */}
      <svg
        aria-hidden
        focusable="false"
        viewBox="0 0 1000 260"
        className="pointer-events-none mx-auto -mb-[3%] block w-full max-w-[1500px] select-none"
      >
        <text
          x="500"
          y="250"
          textAnchor="middle"
          className="fill-paper/[0.07] font-display"
          style={{ fontSize: 330, letterSpacing: "-0.05em" }}
        >
          Phixl
        </text>
      </svg>
    </footer>
  );
}
