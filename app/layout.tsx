import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono, Instrument_Serif } from "next/font/google";
import "./globals.css";
import Analytics from "@/components/Analytics";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://www.phixl.online";

// Body + UI face. Variable font, self-hosted by next/font.
const geist = Geist({ subsets: ["latin"], variable: "--font-geist", display: "swap" });
// Small labels and captions.
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono", display: "swap" });
// Display face for headlines and numerals (marketing site).
const instrument = Instrument_Serif({
  subsets: ["latin"],
  weight: "400",
  style: ["normal", "italic"],
  variable: "--font-instrument",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "Phixl AI | Restore Old Photos",
    template: "%s | Phixl AI",
  },
  description:
    "Restore old family photographs. Free browser-based photo tools that never upload your picture, and AI restoration for damage, fading and faces.",
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [{ url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    siteName: "Phixl AI",
    images: [{ url: "/og-image.png", width: 1200, height: 630, alt: "Phixl AI: restore old photos" }],
  },
  twitter: { card: "summary_large_image", images: ["/og-image.png"] },
};

export const viewport: Viewport = {
  themeColor: "#f5f0e6",
};

// The root layout is deliberately static: no per-request user lookup here.
// The marketing site is pre-rendered; the signed-in app fetches its own user
// in app/(app)/layout.tsx.
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${geist.variable} ${geistMono.variable} ${instrument.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* Marks that JS runs, so scroll-reveal may hide content before it animates in. */}
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
      </head>
      <body className="min-h-screen bg-paper font-sans text-graphite">
        {children}
        <Analytics />
      </body>
    </html>
  );
}
