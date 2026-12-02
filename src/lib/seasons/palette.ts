import { paletteDetails } from "@/lib/data/paletteDetails";
import type { SeasonSlug } from "./index";

export interface SeasonPalette {
  bestColors: readonly string[];
  bestNeutrals: readonly string[];
  worstColors: readonly string[];
}

/** Palette swatches for a season, from the existing palette guide data. */
export function getSeasonPalette(slug: SeasonSlug): SeasonPalette {
  const { bestColors, bestNeutrals, worstColors } = paletteDetails[slug];
  return { bestColors, bestNeutrals, worstColors };
}
