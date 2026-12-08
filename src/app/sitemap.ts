import type { MetadataRoute } from "next";
import { getPublishedArticles } from "@/lib/blog/articles";
import { allPaletteSummaries } from "@/lib/site-data";
import { siteUrl } from "@/lib/site-url";

const lastModified = new Date("2026-08-28");

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Published articles only, in every environment: drafts are never listed.
  const articles = getPublishedArticles();

  const staticRoutes = [
    "",
    "/about",
    "/contact",
    "/faq",
    "/palettes",
    "/privacy-policy",
    "/terms-and-conditions",
    "/tools",
    "/tools/color-picker",
    "/tools/seasonal-color-analysis",
  ];

  return [
    ...staticRoutes.map((route) => ({
      url: `${siteUrl}${route}`,
      lastModified,
      changeFrequency: "weekly" as const,
      priority: route === "" ? 1 : 0.7,
    })),
    ...allPaletteSummaries.map((palette) => ({
      url: `${siteUrl}/palettes/${palette.slug}`,
      lastModified,
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...(articles.length > 0
      ? [
          {
            url: `${siteUrl}/blog`,
            lastModified: new Date(articles[0].updatedAt ?? articles[0].publishedAt!),
            changeFrequency: "weekly" as const,
            priority: 0.7,
          },
        ]
      : []),
    ...articles.map((article) => ({
      url: `${siteUrl}/blog/${article.slug}`,
      lastModified: new Date(article.updatedAt ?? article.publishedAt!),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
