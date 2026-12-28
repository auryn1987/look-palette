import type { MetadataRoute } from "next";
import { getPublishedArticles } from "@/lib/blog/articles";
import { pageContentDates, paletteGuidesContentDate, type ContentRoute } from "@/lib/content-dates";
import { seasonSlugs } from "@/lib/seasons";
import { siteUrl } from "@/lib/site-url";

// Scheduled articles go live by date, without a release.
export const dynamic = "force-dynamic";

const latest = (...dates: string[]) => dates.reduce((a, b) => (b > a ? b : a));

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  // Published articles only, in every environment: drafts are never listed.
  const articles = getPublishedArticles();
  const articleDate = (article: (typeof articles)[number]) => article.updatedAt ?? article.publishedAt!;

  return [
    ...(Object.keys(pageContentDates) as ContentRoute[]).map((route) => ({
      url: `${siteUrl}${route}`,
      lastModified: new Date(pageContentDates[route]),
      changeFrequency: "weekly" as const,
      priority: route === "" ? 1 : 0.7,
    })),
    // A guide also changes when an article about its season is published
    // (its "Related reading" list).
    ...seasonSlugs.map((slug) => ({
      url: `${siteUrl}/palettes/${slug}`,
      lastModified: new Date(
        latest(
          paletteGuidesContentDate,
          ...articles.filter((article) => article.palettes.includes(slug)).map(articleDate),
        ),
      ),
      changeFrequency: "monthly" as const,
      priority: 0.8,
    })),
    ...(articles.length > 0
      ? [
          {
            url: `${siteUrl}/blog`,
            lastModified: new Date(latest(...articles.map(articleDate))),
            changeFrequency: "weekly" as const,
            priority: 0.7,
          },
        ]
      : []),
    ...articles.map((article) => ({
      url: `${siteUrl}/blog/${article.slug}`,
      lastModified: new Date(articleDate(article)),
      changeFrequency: "monthly" as const,
      priority: 0.6,
    })),
  ];
}
