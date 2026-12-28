import { socialLinks } from "@/lib/site-data";
import { absoluteUrl } from "@/lib/site-url";
import { blogAuthors, type Article } from "./schema";

/**
 * schema.org data for an article. Only fields we know are true: no invented
 * dates, ratings, images or people. Drafts have no `datePublished`.
 */
export function blogPostingJsonLd(article: Article) {
  const url = absoluteUrl(`/blog/${article.slug}`);
  const author = blogAuthors[article.author];

  return {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    headline: article.title,
    description: article.description,
    url,
    mainEntityOfPage: url,
    inLanguage: "en",
    articleSection: article.category,
    author: { "@type": author.type, name: author.name },
    publisher: { "@type": "Organization", name: "Look Palette", url: absoluteUrl("/") },
    ...(article.publishedAt
      ? {
          datePublished: article.publishedAt,
          dateModified: article.updatedAt ?? article.publishedAt,
        }
      : {}),
    ...(article.coverImage ? { image: absoluteUrl(article.coverImage) } : {}),
  };
}

export function breadcrumbJsonLd(items: Array<{ name: string; path: string }>) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path),
    })),
  };
}

/** The site's name, logo and own social profiles, for the homepage. */
export function siteJsonLd() {
  const url = absoluteUrl("/");
  const organization = `${url}#organization`;

  return {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", "@id": `${url}#website`, name: "Look Palette", url, inLanguage: "en", publisher: { "@id": organization } },
      {
        "@type": "Organization",
        "@id": organization,
        name: "Look Palette",
        url,
        logo: absoluteUrl("/images/apple-touch-icon.png"),
        sameAs: socialLinks.map((link) => link.href),
      },
    ],
  };
}

/** JSON for a `<script type="application/ld+json">`, with `<` escaped. */
export function serializeJsonLd(data: unknown) {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}
