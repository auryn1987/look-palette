/** The canonical origin. Staging and previews still point canonicals here. */
export const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "https://lookpalette.com";

export function absoluteUrl(path: string) {
  return new URL(path, siteUrl).toString();
}
