import type { SeasonSlug } from "@/lib/seasons";
import type { ProfileVector } from "./types";

/**
 * Provisional heuristic target for each season, used only to classify a
 * person from their answers. These are not a product-colour model.
 *
 * Rule: the season's dominant characteristic sits at ±1; secondary
 * characteristics sit at roughly ±0.2–0.6. Values were not adjusted to make
 * any particular season reachable. See docs/SEASONAL-ASSESSMENT-SPEC.md §4.
 */
export const personProfiles: Readonly<Record<SeasonSlug, ProfileVector>> = {
  "light-spring": { hue: 0.5, value: -1, chroma: 0.3, contrast: -0.3 },
  "warm-spring": { hue: 1, value: -0.3, chroma: 0.5, contrast: 0 },
  "clear-spring": { hue: 0.4, value: 0, chroma: 1, contrast: 0.8 },
  "light-summer": { hue: -0.5, value: -1, chroma: -0.3, contrast: -0.3 },
  "cool-summer": { hue: -1, value: -0.2, chroma: -0.5, contrast: -0.2 },
  "soft-summer": { hue: -0.4, value: 0, chroma: -1, contrast: -0.6 },
  "soft-autumn": { hue: 0.4, value: 0, chroma: -1, contrast: -0.6 },
  "warm-autumn": { hue: 1, value: 0.3, chroma: -0.5, contrast: 0 },
  "deep-autumn": { hue: 0.5, value: 1, chroma: -0.2, contrast: 0.4 },
  "deep-winter": { hue: -0.5, value: 1, chroma: 0.3, contrast: 0.8 },
  "cool-winter": { hue: -1, value: 0.4, chroma: 0.6, contrast: 0.6 },
  "clear-winter": { hue: -0.4, value: 0, chroma: 1, contrast: 1 },
};
