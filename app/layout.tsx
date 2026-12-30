import type { Metadata } from "next";
import { Geist } from "next/font/google";
import "./globals.css";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { createClient } from "@/utils/supabase/server";
import { GoogleAnalytics } from "@next/third-parties/google";

// Geist is a variable font — no weight array needed, self-hosted by next/font.
const geist = Geist({
  subsets: ["latin"],
  variable: "--font-geist",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://www.phixl.online",
  ),
  title: {
    default: "Phixl AI | Restore Old Photos With AI",
    template: "%s | Phixl AI", // Automatically formats child pages like "Login | Phixl AI"
  },
  description:
    "AI photo restoration for old family photographs. Repair scratches, fading and blur — restore one photo free, no account needed.",

  keywords: [
    "AI photo restoration",
    "restore old photos",
    "old photo restoration",
    "restore damaged photos",
    "AI photo enhancer",
  ],
  // ---> Icons Configuration <---
  icons: {
    icon: [
      { url: "/favicon-32x32.png", sizes: "32x32", type: "image/png" },
      { url: "/favicon-16x16.png", sizes: "16x16", type: "image/png" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
  },

  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://www.phixl.online",
    siteName: "Phixl AI",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Phixl AI — restore old photos with AI",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Phixl AI | Restore Old Photos With AI",
    description:
      "Repair scratches, fading and blur in old family photos. Restore one photo free, no account needed.",
    images: ["/og-image.png"],
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabase = await createClient(); // Fixed minor typo here from supabse to supabase
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return (
    <html lang="en" className={geist.variable}>
      <body className="bg-canvas text-ink min-h-screen font-sans">
        <Navbar user={user} />
        {children}
        <Footer />
        <GoogleAnalytics gaId="G-FXCFR0KDD2" />
      </body>
    </html>
  );
}
