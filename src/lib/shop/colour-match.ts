/**
 * Garment colour matching: is this colour variant in this season's palette?
 *
 * This is a palette-proximity check on a garment's measured colours. It is
 * NOT the assessment's person-classification scoring, and it must not import
 * from `src/lib/assessment`. It is deterministic (same input, same output),
 * explainable (every decision has a reason) and makes no scientific claim:
 * it says a colour is close to the palette's reference swatches, nothing more.
 * See docs/SHOP-COLOUR-MATCHING.md for the rules and known false positives.
 */

import { describeColor, hexToOklch } from "@/lib/color-description";
import { type SeasonSlug, seasons } from "@/lib/seasons";
import { getSeasonPalette } from "@/lib/seasons/palette";
import { type GarmentReference, garmentReferences } from "./garment-references";
import type { ColourEvidence, ColourMatch, ProductVariant, VariantMatch } from "./types";

/** Distances are Euclidean OKLab distance ×100 (roughly 1 = just noticeable). */
export const thresholds = {
  /** Within this of a palette swatch: a close match. */
  close: 3.5,
  /** Within this: still in the palette. Beyond it: not recommended. */
  good: 6,
  /** OKLCH chroma below this is treated as a neutral (greys, black, white, most beiges). */
  neutralChroma: 0.04,
  /** Colours covering less than this share of the garment (trim, buttons) are ignored. */
  significantCoverage: 0.15,
  /** A garment needs one colour covering at least this much, or it goes to manual review. */
  dominantCoverage: 0.4,
  /** Allowed overshoot beyond the palette's own lightness range (OKLCH L). */
  lightnessMargin: 0.05,
  /** Allowed overshoot beyond the palette's most vivid swatch (OKLCH C). */
  chromaMargin: 0.03,
  /** A colour may differ from its nearest swatch by at most this much chroma (OKLCH C). */
  chromaTolerance: 0.04,
  /**
   * Between neutrals, tint differences count this many times over: a faint
   * tint is what separates a warm grey from a cool one.
   */
  neutralTintWeight: 2,
  /** A colour this vivid (OKLCH C) or more has a meaningful hue... */
  hueChroma: 0.08,
  /** ...and must be within this many degrees of its nearest swatch's hue (warmth). */
  hueTolerance: 8,
  /** Neutral tints below this chroma are too faint to call warm or cool. */
  tintChroma: 0.008,
} as const;

interface Lab {
  hex: string;
  l: number;
  a: number;
  b: number;
  c: number;
  h: number;
  /** Set when this is an extended garment reference rather than a display swatch. */
  garment?: GarmentReference;
}

function toLab(hex: string): Lab {
  const lch = hexToOklch(hex);
  if (!lch) throw new Error(`Invalid colour: ${hex}`);
  const radians = (lch.h * Math.PI) / 180;
  return { hex: hex.toLowerCase(), l: lch.l, c: lch.c, h: lch.h, a: lch.c * Math.cos(radians), b: lch.c * Math.sin(radians) };
}

/** Euclidean OKLab distance ×100, rounded to 0.1 so results are stable across platforms. */
export function colourDistance(x: string, y: string): number {
  return labDistance(toLab(x), toLab(y));
}

function labDistance(p: Lab, q: Lab, tintWeight = 1) {
  return Math.round(Math.hypot(p.l - q.l, tintWeight * (p.a - q.a), tintWeight * (p.b - q.b)) * 1000) / 10;
}

interface PaletteReference {
  colours: Lab[];
  neutrals: Lab[];
  avoid: Lab[];
  minL: number;
  maxL: number;
  maxC: number;
}

/**
 * Which references to match against:
 * - `display`: the season's 15 palette-guide swatches (the shop's current default);
 * - `extended`: those plus the proposed garment references in
 *   `garment-references.ts` (pending owner review).
 */
export type ReferenceSet = "display" | "extended";

export interface MatchOptions {
  references?: ReferenceSet;
}

const referenceCache = new Map<string, PaletteReference>();

function paletteReference(season: SeasonSlug, set: ReferenceSet): PaletteReference {
  const key = `${season}:${set}`;
  const cached = referenceCache.get(key);
  if (cached) return cached;
  const palette = getSeasonPalette(season);
  const extra = set === "extended" ? garmentReferences[season] : [];
  const garment = (kind: GarmentReference["kind"]) =>
    extra.filter((ref) => ref.kind === kind).map((ref) => ({ ...toLab(ref.hex), garment: ref }));
  const colours = [...palette.bestColors.map(toLab), ...garment("colour")];
  const neutrals = [...palette.bestNeutrals.map(toLab), ...garment("neutral")];
  const all = [...colours, ...neutrals];
  const reference = {
    colours,
    neutrals,
    avoid: palette.worstColors.map(toLab),
    minL: Math.min(...all.map((x) => x.l)),
    maxL: Math.max(...all.map((x) => x.l)),
    maxC: Math.max(...all.map((x) => x.c)),
  };
  referenceCache.set(key, reference);
  return reference;
}

/** How a reference is named in reasons: garment references say so. */
function referenceName(ref: Lab) {
  return ref.garment ? `${ref.garment.name} (a garment reference)` : describeColor(ref.hex);
}

function hueGap(p: Lab, q: Lab) {
  const gap = Math.abs(p.h - q.h) % 360;
  return Math.min(gap, 360 - gap);
}

function nearest(target: Lab, candidates: Lab[], tintWeight = 1) {
  let best: { ref: Lab; distance: number } | null = null;
  // Ties go to the earlier swatch, so the result never depends on sort stability.
  for (const ref of candidates) {
    const distance = labDistance(target, ref, tintWeight);
    if (!best || distance < best.distance) best = { ref, distance };
  }
  return best;
}

/**
 * Match one colour against a season's palette.
 *
 * - Neutrals (low chroma) are compared only with neutral swatches, so a grey
 *   is never "matched" to a muted blue just because both are dull, and their
 *   tint differences are weighted up, so a cool grey does not pass for a warm one.
 * - Chromatic colours are compared with every swatch (palettes' neutral lists
 *   include camels, navies and olives that have real colour).
 * - Warmth is judged against the matched reference, not by a warm/cool
 *   label: when both have a tint, vivid pairs must be within `hueTolerance`
 *   degrees (so a blue-red does not pass for an orange-red) and low-chroma
 *   pairs must lean the same way (so a bluish charcoal does not pass for a
 *   brownish one, nor chocolate for charcoal). Garment-level "warm"/"cool"
 *   labels are a common source of false positives, so none are used.
 * - The colour matches the closest reference that passes every per-reference
 *   rule (warmth, chroma, distance), so adding references never removes a match.
 * - Guards for lightness and chroma reject colours outside the palette's own
 *   range even when one swatch happens to be near, and a chromatic colour
 *   must be about as vivid as its nearest swatch (clear vs soft palettes).
 * - A colour closer to one of the palette's "worst colors" than to its best
 *   swatch is rejected.
 */
export function matchColour(
  season: SeasonSlug,
  hex: string,
  coverage = 1,
  role: ColourMatch["role"] = "main",
  options: MatchOptions = {},
): ColourMatch {
  const reference = paletteReference(season, options.references ?? "display");
  const target = toLab(hex);
  const neutral = target.c < thresholds.neutralChroma;
  const name = seasons[season].name;

  const neutralCandidates = [...reference.neutrals, ...reference.colours].filter(
    (ref) => ref.c < thresholds.neutralChroma,
  );
  const candidates = neutral ? neutralCandidates : [...reference.colours, ...reference.neutrals];
  const tintWeight = neutral ? thresholds.neutralTintWeight : 1;
  const found = nearest(target, candidates, tintWeight);
  // `nearest` reports the reference that was matched, or the nearest one on failure.
  const result = (ok: boolean, reason: string, matched = found): ColourMatch => ({
    hex: target.hex,
    coverage,
    role,
    neutral,
    nearest: matched
      ? {
          hex: matched.ref.hex,
          name: matched.ref.garment ? matched.ref.garment.name : describeColor(matched.ref.hex),
          distance: matched.distance,
          set: reference.neutrals.includes(matched.ref) ? "neutrals" : "colours",
          source: matched.ref.garment ? "garment-reference" : "palette",
        }
      : null,
    ok,
    reason,
  });

  if (!found) {
    return result(false, `${name} has no neutral like ${describeColor(hex)}.`);
  }

  // Palette-wide guards.
  if (target.l > reference.maxL + thresholds.lightnessMargin) {
    return result(false, `Lighter than any colour in the ${name} palette.`);
  }
  if (target.l < reference.minL - thresholds.lightnessMargin) {
    return result(false, `Darker than any colour in the ${name} palette.`);
  }
  if (target.c > reference.maxC + thresholds.chromaMargin) {
    return result(false, `More vivid than any colour in the ${name} palette.`);
  }

  // Per-reference rules. The colour matches the closest reference that passes
  // all of them, so adding references can only add matches, never remove one.
  const failure = (ref: Lab, distance: number): string | null => {
    // Warmth: compared only when both colours have a tint. Vivid pairs must
    // share a hue; low-chroma pairs must at least lean the same way.
    if (target.c >= thresholds.tintChroma && ref.c >= thresholds.tintChroma) {
      const vivid = target.c >= thresholds.hueChroma && ref.c >= thresholds.hueChroma;
      if (vivid && hueGap(target, ref) > thresholds.hueTolerance) {
        return `A different hue from the nearest ${name} colour, ${referenceName(ref)}.`;
      }
      if (!vivid && hueGap(target, ref) > 90) {
        return `Its tint leans the opposite way to the nearest ${name} ${neutral ? "neutral" : "colour"}, ${referenceName(ref)}.`;
      }
    }
    if (!neutral && Math.abs(target.c - ref.c) > thresholds.chromaTolerance) {
      return `${target.c > ref.c ? "More vivid" : "More muted"} than the nearest ${name} colour, ${referenceName(ref)}.`;
    }
    if (distance > thresholds.good) {
      return `Not close to any ${name} ${neutral ? "neutral" : "colour"} (nearest is ${referenceName(ref)}).`;
    }
    return null;
  };

  const ranked = candidates
    .map((ref, index) => ({ ref, index, distance: labDistance(target, ref, tintWeight) }))
    .sort((x, y) => x.distance - y.distance || x.index - y.index);
  const passing = ranked.find(({ ref, distance }) => failure(ref, distance) === null);

  if (!passing) {
    return result(false, failure(found.ref, found.distance)!);
  }

  const avoided = nearest(target, reference.avoid, tintWeight);
  if (avoided && avoided.distance < passing.distance) {
    return result(false, `Closer to ${describeColor(avoided.ref.hex)}, a colour ${name} avoids, than to its best colours.`);
  }

  const closeness = passing.distance <= thresholds.close ? "Close to" : "Near";
  return result(
    true,
    `${closeness} ${referenceName(passing.ref)} in the ${name} ${neutral ? "neutrals" : "palette"}.`,
    passing,
  );
}

function invalidEvidence(evidence: ColourEvidence): string | null {
  if (evidence.colours.length === 0) return "No colours recorded.";
  const total = evidence.colours.reduce((sum, colour) => sum + colour.coverage, 0);
  if (evidence.colours.some((colour) => !(colour.coverage > 0) || !hexToOklch(colour.hex)) || total > 1.001) {
    return "Colour record is invalid.";
  }
  return null;
}

/**
 * Is this variant suitable for this season? Decided only from the variant's
 * own colour evidence, never from the product title, the merchant's colour
 * name or any other variant.
 */
export function matchVariant(season: SeasonSlug, variant: ProductVariant, options: MatchOptions = {}): VariantMatch {
  const base = { season, variantId: variant.id, tier: null, distance: null, colours: [] };
  const evidence = variant.colour;

  if (!evidence || evidence.source === "name-only") {
    return {
      ...base,
      status: "needs-review",
      reasons: [`Only the colour name "${variant.merchantColourName}" is known; names are not used for matching.`],
    };
  }
  const invalid = invalidEvidence(evidence);
  if (invalid) return { ...base, status: "needs-review", reasons: [invalid] };

  // Largest share first; ties by hex so the order is deterministic.
  const sorted = [...evidence.colours].sort((x, y) => y.coverage - x.coverage || x.hex.localeCompare(y.hex));
  if (sorted[0].coverage < thresholds.dominantCoverage) {
    return {
      ...base,
      status: "needs-review",
      reasons: ["No single colour covers most of the garment (a print or colour-block); it needs a person to judge."],
    };
  }

  const colours = sorted.map((colour, index) =>
    matchColour(
      season,
      colour.hex,
      colour.coverage,
      index === 0 ? "main" : colour.coverage >= thresholds.significantCoverage ? "significant" : "ignored",
      options,
    ),
  );
  const counted = colours.filter((colour) => colour.role !== "ignored");
  const failed = counted.filter((colour) => !colour.ok);
  const ignored = colours.length - counted.length;

  if (failed.length > 0) {
    return {
      ...base,
      colours,
      status: "not-recommended",
      reasons: failed.map((colour) => `${capitalise(describeColor(colour.hex))} (${percent(colour.coverage)}): ${colour.reason}`),
    };
  }

  const weight = counted.reduce((sum, colour) => sum + colour.coverage, 0);
  const distance =
    Math.round((counted.reduce((sum, colour) => sum + colour.coverage * colour.nearest!.distance, 0) / weight) * 10) / 10;
  const tier = counted.every((colour) => colour.nearest!.distance <= thresholds.close) ? "close" : "good";
  const reasons = counted.map((colour) =>
    counted.length === 1 ? colour.reason : `${capitalise(describeColor(colour.hex))} (${percent(colour.coverage)}): ${colour.reason}`,
  );
  if (ignored > 0) reasons.push(`Small details under ${percent(thresholds.significantCoverage)} of the garment were not checked.`);

  return { ...base, colours, status: "recommended", tier, distance, reasons };
}

/** The variants of a product that suit a season, closest first. */
export function suitableVariants(season: SeasonSlug, variants: ProductVariant[], options: MatchOptions = {}) {
  return variants
    .map((variant) => ({ variant, match: matchVariant(season, variant, options) }))
    .filter(({ match }) => match.status === "recommended")
    .sort((x, y) => x.match.distance! - y.match.distance! || x.variant.id.localeCompare(y.variant.id));
}

function capitalise(text: string) {
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function percent(share: number) {
  return `${Math.round(share * 100)}%`;
}
