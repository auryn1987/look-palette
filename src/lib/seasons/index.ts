/**
 * Canonical identity of the 12 seasons, shared by the palette guides, the
 * self-assessment and (later) shopping.
 *
 * This module holds identity only, so it is cheap to import from client
 * components. Palette swatches are in `./palette` (server-side data). The assessment's
 * person-classification profiles live in `src/lib/assessment` and are not a
 * product-colour matching model.
 */

export const seasonFamilies = ["spring", "summer", "autumn", "winter"] as const;
export type SeasonFamily = (typeof seasonFamilies)[number];

/** The characteristic that defines the season within the 12-season system. */
export type SeasonDominant = "light" | "warm" | "clear" | "cool" | "soft" | "deep";

export interface Season {
  slug: SeasonSlug;
  name: string;
  family: SeasonFamily;
  dominant: SeasonDominant;
  /** The season in the other family that shares the same dominant. */
  sister: SeasonSlug;
}

/**
 * Wheel order: each season sits between the two seasons it blends into.
 * The list wraps around, so Warm Spring neighbours Light Spring.
 */
export const seasonSlugs = [
  "light-spring",
  "light-summer",
  "cool-summer",
  "soft-summer",
  "soft-autumn",
  "warm-autumn",
  "deep-autumn",
  "deep-winter",
  "cool-winter",
  "clear-winter",
  "clear-spring",
  "warm-spring",
] as const;

export type SeasonSlug = (typeof seasonSlugs)[number];

export const seasons: Record<SeasonSlug, Season> = {
  "light-spring": { slug: "light-spring", name: "Light Spring", family: "spring", dominant: "light", sister: "light-summer" },
  "light-summer": { slug: "light-summer", name: "Light Summer", family: "summer", dominant: "light", sister: "light-spring" },
  "cool-summer": { slug: "cool-summer", name: "Cool Summer", family: "summer", dominant: "cool", sister: "cool-winter" },
  "soft-summer": { slug: "soft-summer", name: "Soft Summer", family: "summer", dominant: "soft", sister: "soft-autumn" },
  "soft-autumn": { slug: "soft-autumn", name: "Soft Autumn", family: "autumn", dominant: "soft", sister: "soft-summer" },
  "warm-autumn": { slug: "warm-autumn", name: "Warm Autumn", family: "autumn", dominant: "warm", sister: "warm-spring" },
  "deep-autumn": { slug: "deep-autumn", name: "Deep Autumn", family: "autumn", dominant: "deep", sister: "deep-winter" },
  "deep-winter": { slug: "deep-winter", name: "Deep Winter", family: "winter", dominant: "deep", sister: "deep-autumn" },
  "cool-winter": { slug: "cool-winter", name: "Cool Winter", family: "winter", dominant: "cool", sister: "cool-summer" },
  "clear-winter": { slug: "clear-winter", name: "Clear Winter", family: "winter", dominant: "clear", sister: "clear-spring" },
  "clear-spring": { slug: "clear-spring", name: "Clear Spring", family: "spring", dominant: "clear", sister: "clear-winter" },
  "warm-spring": { slug: "warm-spring", name: "Warm Spring", family: "spring", dominant: "warm", sister: "warm-autumn" },
};

export function isSeasonSlug(value: string): value is SeasonSlug {
  return (seasonSlugs as readonly string[]).includes(value);
}

/** The two seasons either side of `slug` on the wheel. */
export function wheelNeighbours(slug: SeasonSlug): [SeasonSlug, SeasonSlug] {
  const index = seasonSlugs.indexOf(slug);
  const count = seasonSlugs.length;

  return [
    seasonSlugs[(index + count - 1) % count],
    seasonSlugs[(index + 1) % count],
  ];
}

/**
 * Path of a season's palette guide. `fromAssessment` adds `?from=assessment`,
 * which only marks where the visit came from: links never carry answers,
 * scores or anything else about the visitor.
 */
export function paletteGuidePath(slug: SeasonSlug, options: { fromAssessment?: boolean } = {}) {
  return options.fromAssessment ? `/palettes/${slug}?from=assessment` : `/palettes/${slug}`;
}
