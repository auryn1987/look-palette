import {
  type SeasonDominant,
  type SeasonFamily,
  type SeasonSlug,
  seasons,
  wheelNeighbours,
} from "./index";

/**
 * Palette characteristics for season comparisons, derived only from each
 * season's canonical family and dominant. This describes the palettes, not a
 * person, and it is not used for scoring. The assessment's person profiles
 * stay in `src/lib/assessment`.
 *
 * Rule (the standard 12-season structure): the family sets a lean of ±1 on
 * each axis, and the season's dominant pushes its own axis to ±2.
 */
export const paletteAxes = ["undertone", "depth", "clarity"] as const;
export type PaletteAxis = (typeof paletteAxes)[number];

/** −2 to +2. undertone: −cool/+warm · depth: −light/+deep · clarity: −soft/+bright */
export type AxisLevel = -2 | -1 | 1 | 2;
export type PaletteCharacteristics = Record<PaletteAxis, AxisLevel>;

const familyLeans: Record<SeasonFamily, PaletteCharacteristics> = {
  spring: { undertone: 1, depth: -1, clarity: 1 },
  summer: { undertone: -1, depth: -1, clarity: -1 },
  autumn: { undertone: 1, depth: 1, clarity: -1 },
  winter: { undertone: -1, depth: 1, clarity: 1 },
};

const dominantAxis: Record<SeasonDominant, [PaletteAxis, AxisLevel]> = {
  warm: ["undertone", 2],
  cool: ["undertone", -2],
  light: ["depth", -2],
  deep: ["depth", 2],
  clear: ["clarity", 2],
  soft: ["clarity", -2],
};

export function paletteCharacteristics(slug: SeasonSlug): PaletteCharacteristics {
  const { family, dominant } = seasons[slug];
  const [axis, level] = dominantAxis[dominant];
  return { ...familyLeans[family], [axis]: level };
}

export const axisNames: Record<PaletteAxis, string> = {
  undertone: "Undertone",
  depth: "Depth",
  clarity: "Clarity",
};

export const axisLevelNames: Record<PaletteAxis, Record<AxisLevel, string>> = {
  undertone: { [-2]: "Cool", [-1]: "Cool-neutral", 1: "Warm-neutral", 2: "Warm" },
  depth: { [-2]: "Light", [-1]: "Light to medium", 1: "Medium to deep", 2: "Deep" },
  clarity: { [-2]: "Soft and muted", [-1]: "Slightly muted", 1: "Fairly clear", 2: "Bright and clear" },
};

/** [lower, higher] comparatives, e.g. "cooler" than / "warmer" than. */
const axisComparatives: Record<PaletteAxis, [string, string]> = {
  undertone: ["cooler", "warmer"],
  depth: ["lighter", "deeper"],
  clarity: ["softer", "brighter"],
};

/** Tie-break order when no dominant decides: temperature first, then clarity. */
const axisPriority: PaletteAxis[] = ["undertone", "clarity", "depth"];

export interface SeasonDifference {
  axis: PaletteAxis;
  /** e.g. "Warm Spring's colors are brighter, while Warm Autumn's are softer." */
  summary: string;
}

/**
 * The characteristic that differs most between two palettes. Ties go to the
 * first season's dominant, then the second's, then `axisPriority`.
 */
export function distinguishingCharacteristic(a: SeasonSlug, b: SeasonSlug): SeasonDifference {
  const ca = paletteCharacteristics(a);
  const cb = paletteCharacteristics(b);
  const gap = (axis: PaletteAxis) => Math.abs(ca[axis] - cb[axis]);
  const largest = Math.max(...paletteAxes.map(gap));
  const candidates = paletteAxes.filter((axis) => gap(axis) === largest);
  const preferred = [dominantAxis[seasons[a].dominant][0], dominantAxis[seasons[b].dominant][0], ...axisPriority];
  const axis = preferred.find((candidate) => candidates.includes(candidate))!;

  const [lower, higher] = axisComparatives[axis];
  const aWord = ca[axis] > cb[axis] ? higher : lower;
  const bWord = ca[axis] > cb[axis] ? lower : higher;

  return {
    axis,
    summary: `${seasons[a].name}'s colors are ${aWord}, while ${seasons[b].name}'s are ${bWord}.`,
  };
}

/**
 * Canonical seasons worth comparing with `slug`: its sister, then its two
 * wheel neighbours.
 */
export function relatedSeasons(slug: SeasonSlug): SeasonSlug[] {
  return [seasons[slug].sister, ...wheelNeighbours(slug)];
}
