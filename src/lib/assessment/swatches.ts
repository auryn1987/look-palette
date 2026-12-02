import type { Dimension } from "./types";

/**
 * Versioned colour tokens for the assessment UI. Presentation only: nothing
 * here affects scoring. See docs/SWATCH-SPEC.md for the rationale.
 *
 * Comparison swatches are defined in OKLCH (L 0–1, C, h°) so that each pair
 * differs on one dimension only; `hex` is the sRGB rendering, checked by
 * tests/assessment/swatches.test.ts. Illustrative swatches (hair, eyes,
 * skin) are representative colours only and have no OKLCH constraint.
 */
export const SWATCH_VERSION = "2026-12-02.1";

export interface Swatch {
  name: string;
  hex: string;
  oklch?: readonly [l: number, c: number, h: number];
}

const s = (name: string, hex: string, oklch?: Swatch["oklch"]): Swatch => ({ name, hex, oklch });

export interface ComparisonSpec {
  /** The dimension the pair isolates. */
  dimension: Dimension;
  /** Option shown as "Set A" and "Set B". Sides alternate across questions. */
  a: string;
  b: string;
  /** Which OKLCH channel differs between paired swatches; the others match. */
  varies: "h" | "l" | "c" | "lc";
}

/** Comparison questions: which option is shown as Set A / Set B. */
export const comparisons: Record<string, ComparisonSpec> = {
  warm_cool_set: { dimension: "hue", a: "warm", b: "cool", varies: "h" },
  bright_muted_set: { dimension: "chroma", a: "muted", b: "bright", varies: "c" },
  light_deep_set: { dimension: "value", a: "deep", b: "light", varies: "l" },
  black_vs_soft_dark: { dimension: "contrast", a: "softer", b: "black", varies: "l" },
  white_vs_cream: { dimension: "hue", a: "cream", b: "white", varies: "lc" },
  metal_comparison: { dimension: "hue", a: "gold", b: "silver", varies: "lc" },
  followup_hue: { dimension: "hue", a: "rose", b: "peach", varies: "h" },
  followup_value: { dimension: "value", a: "pastel", b: "navy", varies: "l" },
  followup_chroma: { dimension: "chroma", a: "clear", b: "dusty", varies: "c" },
  followup_contrast: { dimension: "contrast", a: "tonal", b: "black_white", varies: "lc" },
};

/** Swatches per question and option. Paired comparison lists are index-aligned. */
export const optionSwatches: Record<string, Record<string, readonly Swatch[]>> = {
  hair_colour: {
    light_ash_blonde: [s("Light ash blonde", "#C8B99A")],
    light_golden_blonde: [s("Light golden blonde", "#E0B86F")],
    dark_ash_blonde: [s("Dark ash blonde", "#9C8A70")],
    light_golden_brown: [s("Light golden brown", "#A87B4F")],
    medium_ash_brown: [s("Medium ash brown", "#6E5D4E")],
    medium_warm_brown: [s("Medium warm brown", "#7A4A2A")],
    copper: [s("Copper", "#B5562A")],
    auburn: [s("Auburn", "#7E2F1E")],
    dark_brown: [s("Dark brown", "#3B2A20")],
    black: [s("Black", "#151112")],
    grey_white: [s("Silver grey", "#B9B9B9"), s("White", "#EEEEEE")],
  },
  eye_colour: {
    icy_blue_grey: [s("Icy blue", "#A7C3D6"), s("Grey", "#9AA5AD")],
    blue_green: [s("Blue-green", "#4E8C8A")],
    green: [s("Green", "#5F8A4A")],
    hazel: [s("Green-gold", "#7A7A3C"), s("Brown-gold", "#8A6A3A")],
    amber_light_brown: [s("Amber", "#A0692B")],
    medium_brown: [s("Medium brown", "#6B4226")],
    dark_brown: [s("Dark brown", "#2E1C14")],
  },
  // Three depths per undertone, so no undertone is tied to one skin depth.
  skin_undertone: {
    pink: [s("Light, rosy", "#F3CFC6"), s("Medium, rosy", "#C98E7E"), s("Deep, rosy", "#6E3F38")],
    golden: [s("Light, golden", "#F2D3A8"), s("Medium, golden", "#C99058"), s("Deep, golden", "#6E4424")],
    neutral: [s("Light, neutral", "#EFD0B5"), s("Medium, neutral", "#C39070"), s("Deep, neutral", "#6A4430")],
    olive: [s("Light, olive", "#D8C69E"), s("Medium, olive", "#A88E5E"), s("Deep, olive", "#5E4B2C")],
  },
  // Abstract greyscale triplets (hair, skin, eyes): contrast is shown as a
  // difference in lightness, independent of skin depth.
  contrast: {
    low: [s("Hair", "#6E6E6E"), s("Skin", "#8A8A8A"), s("Eyes", "#7B7B7B")],
    medium: [s("Hair", "#3D3D3D"), s("Skin", "#9C9C9C"), s("Eyes", "#6B6B6B")],
    high: [s("Hair", "#121212"), s("Skin", "#D9D9D9"), s("Eyes", "#7B7B7B")],
  },
  overall_depth: {
    light: [s("Light grey", "#D4D4D4"), s("Light grey", "#C2C2C2"), s("Light grey", "#B0B0B0")],
    medium: [s("Mid grey", "#9C9C9C"), s("Mid grey", "#868686"), s("Mid grey", "#707070")],
    deep: [s("Dark grey", "#4F4F4F"), s("Dark grey", "#3A3A3A"), s("Dark grey", "#262626")],
  },
  warm_cool_set: {
    warm: [s("Coral", "#E2805E", [0.7, 0.13, 40]), s("Camel", "#AE936F", [0.68, 0.06, 75]), s("Moss green", "#748A4C", [0.6, 0.09, 125])],
    cool: [s("Rose", "#DF7A9B", [0.7, 0.13, 0]), s("Blue-grey", "#809BBD", [0.68, 0.06, 255]), s("Teal green", "#319287", [0.6, 0.09, 185])],
  },
  bright_muted_set: {
    bright: [s("Clear red", "#D33B36", [0.58, 0.19, 27]), s("Cobalt blue", "#2971C6", [0.55, 0.15, 255]), s("Clear green", "#25984D", [0.6, 0.15, 150])],
    muted: [s("Brick", "#A06A64", [0.58, 0.07, 27]), s("Dusty blue", "#5E738F", [0.55, 0.05, 255]), s("Sage", "#6B8971", [0.6, 0.05, 150])],
  },
  light_deep_set: {
    light: [s("Pale pink", "#F4C1CF", [0.86, 0.06, 0]), s("Pale blue", "#B9D4F1", [0.86, 0.05, 250]), s("Pale green", "#B6DCC6", [0.86, 0.05, 160])],
    deep: [s("Deep rose", "#683F4C", [0.42, 0.06, 0]), s("Deep blue", "#384F68", [0.42, 0.05, 250]), s("Deep green", "#345644", [0.42, 0.05, 160])],
  },
  black_vs_soft_dark: {
    black: [s("Pure black", "#000000", [0, 0, 0])],
    softer: [s("Charcoal", "#3A3A3A", [0.35, 0, 0])],
  },
  white_vs_cream: {
    white: [s("Pure white", "#FFFFFF", [1, 0, 0])],
    cream: [s("Cream", "#F8F1DF", [0.96, 0.025, 90])],
  },
  metal_comparison: {
    gold: [s("Gold tone", "#D7B355", [0.78, 0.12, 88])],
    silver: [s("Silver tone", "#BEBEBE", [0.8, 0, 0])],
  },
  followup_hue: {
    peach: [s("Peach pink", "#EFB696", [0.82, 0.08, 50])],
    rose: [s("Rose pink", "#F0AFC2", [0.82, 0.08, 0])],
  },
  followup_value: {
    pastel: [s("Pastel blue", "#BCD3F2", [0.86, 0.05, 255])],
    navy: [s("Navy", "#23364F", [0.33, 0.05, 255])],
  },
  followup_chroma: {
    clear: [s("Clear teal", "#0F9293", [0.6, 0.1, 195])],
    dusty: [s("Dusty teal", "#648888", [0.6, 0.04, 195])],
  },
  followup_contrast: {
    black_white: [s("Black", "#000000", [0, 0, 0]), s("White", "#FFFFFF", [1, 0, 0])],
    tonal: [s("Taupe", "#655C52", [0.48, 0.02, 70]), s("Light taupe", "#8E8479", [0.62, 0.02, 70])],
  },
};

/** Swatches shown with the question itself rather than with an option. */
export const questionSwatches: Record<string, readonly Swatch[]> = {
  saturated_colours: [
    s("Cobalt", "#1F4FCC", [0.48, 0.2, 264]),
    s("Fuchsia", "#DE1994", [0.6, 0.24, 350]),
    s("Emerald", "#179765", [0.6, 0.13, 160]),
  ],
};
