import SiteHeader from "@/components/site/SiteHeader";
import SiteFooter from "@/components/site/SiteFooter";

// The public marketing site. No per-request data here, so every page in this
// group can be pre-rendered and served from the CDN.
export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="paper-theme paper-grain min-h-screen font-sans text-graphite antialiased">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70] focus:bg-graphite focus:px-4 focus:py-2 focus:text-paper"
      >
        Skip to content
      </a>
      <SiteHeader />
      <main id="main">{children}</main>
      <SiteFooter />
    </div>
  );
}
