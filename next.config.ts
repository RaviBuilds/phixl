import type { NextConfig } from "next";

const SUPABASE_HOST = "oztifmelmrkrnfwbjjtf.supabase.co";

/**
 * Content-Security-Policy.
 *
 * Shipped as REPORT-ONLY: browsers log violations to the console without
 * blocking anything. Razorpay checkout, Turnstile and Google Analytics load
 * scripts and frames from several hosts; once you have loaded a real checkout
 * and seen no violations, rename the header to `Content-Security-Policy` below.
 */
const csp = [
  "default-src 'self'",
  // Next.js inlines small bootstrap scripts; nonces would make every page dynamic.
  "script-src 'self' 'unsafe-inline' https://checkout.razorpay.com https://challenges.cloudflare.com https://www.googletagmanager.com https://web3forms.com https://js.hcaptcha.com https://*.hcaptcha.com",
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' data: blob: https://${SUPABASE_HOST} https://www.google-analytics.com https://*.razorpay.com`,
  "font-src 'self' data:",
  `connect-src 'self' https://${SUPABASE_HOST} wss://${SUPABASE_HOST} https://*.razorpay.com https://lumberjack.razorpay.com https://www.google-analytics.com https://*.google-analytics.com https://*.analytics.google.com https://www.googletagmanager.com https://challenges.cloudflare.com https://api.web3forms.com https://*.hcaptcha.com`,
  "frame-src https://api.razorpay.com https://checkout.razorpay.com https://challenges.cloudflare.com https://*.hcaptcha.com",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self' https://api.web3forms.com",
  "frame-ancestors 'none'",
].join("; ");

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), payment=(self \"https://checkout.razorpay.com\")",
  },
  { key: "Content-Security-Policy-Report-Only", value: csp },
];

const nextConfig: NextConfig = {
  output: "standalone",
  poweredByHeader: false,
  // The watermark is read from disk at runtime by lib/watermark.ts; make sure
  // it is bundled with the functions that restore photos.
  outputFileTracingIncludes: {
    "/dashboard": ["./public/watermark.svg"],
    "/api/restore/anonymous": ["./public/watermark.svg"],
  },
  images: {
    formats: ["image/avif", "image/webp"],
    remotePatterns: [
      {
        protocol: "https",
        hostname: SUPABASE_HOST,
        port: "",
        pathname: "/storage/v1/object/public/**",
      },
      {
        protocol: "https",
        hostname: SUPABASE_HOST,
        port: "",
        pathname: "/storage/v1/object/sign/**",
      },
    ],
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
