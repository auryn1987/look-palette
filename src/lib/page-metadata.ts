import type { Metadata } from "next";

/** JPEG, not AVIF: social crawlers handle AVIF poorly. */
export const defaultShareImage = { url: "/og/hero-spring-clear.jpg", width: 1200, height: 630, alt: "Look Palette" };

export const defaultOpenGraph = {
  type: "website",
  siteName: "Look Palette",
  locale: "en_US",
  images: [defaultShareImage],
} satisfies Metadata["openGraph"];

export const defaultTwitter = {
  card: "summary_large_image",
  images: [defaultShareImage.url],
} satisfies Metadata["twitter"];

/**
 * Metadata for an indexable page: its title and description, plus a canonical
 * URL, so addresses with a query (campaign tags, `?mode=`) count as the same
 * page. `path` is the page's own path.
 */
export function pageMetadata({
  path,
  ...metadata
}: { path: `/${string}` } & Required<Pick<Metadata, "title" | "description">>): Metadata {
  return {
    ...metadata,
    alternates: { canonical: path },
    openGraph: { ...defaultOpenGraph, url: path },
  };
}

/** For placeholder pages with nothing to find in search. */
export const noindex = { index: false, follow: true } satisfies Metadata["robots"];
