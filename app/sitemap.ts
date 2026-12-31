import { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";

export default function sitemap(): MetadataRoute.Sitemap {
  const now = new Date();
  const page = (path: string, priority: number, changeFrequency: "weekly" | "monthly" | "yearly") => ({
    url: `${SITE_URL}${path}`,
    lastModified: now,
    changeFrequency,
    priority,
  });

  // Public, indexable pages only.
  return [
    page("", 1.0, "weekly"),
    page("/photo-lab", 0.9, "monthly"),
    page("/pricing", 0.8, "monthly"),
    page("/contact", 0.5, "yearly"),
    page("/privacy", 0.3, "yearly"),
    page("/terms", 0.3, "yearly"),
    page("/refund-policy", 0.3, "yearly"),
  ];
}
