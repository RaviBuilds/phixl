import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Phixl AI | Photo Restoration",
    short_name: "Phixl AI",
    description: "Restore old, faded and damaged family photos.",
    start_url: "/",
    display: "standalone",
    background_color: "#f5f0e6",
    theme_color: "#7b2230",
    icons: [
      { src: "/android-chrome-192x192.png", sizes: "192x192", type: "image/png" },
      { src: "/android-chrome-512x512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
