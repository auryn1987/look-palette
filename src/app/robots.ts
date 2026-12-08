import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site-url";

/**
 * Cloudflare's managed robots.txt (the zone's content-signals policy) is
 * combined with this file at the edge, so this lists only what the site
 * itself needs: crawling allowed, the sitemap, and the hidden shop prototype
 * and API routes excluded. Staging is also kept out of search by the Worker's
 * X-Robots-Tag header. See docs/BLOG.md, "robots.txt".
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: "*",
      allow: "/",
      disallow: ["/api/", "/shop"],
    },
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
