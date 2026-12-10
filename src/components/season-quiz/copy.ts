import type { Dimension, Lean } from "@/lib/assessment";

/** Approved wording (2026-12-02; US spelling approved). Do not change without approval. */
export const ASSESSMENT_DISCLAIMER =
  "This is an educational self-assessment, not a definitive color analysis. Lighting, screen settings and personal observations can affect your results. Comparing fabrics near your face in natural daylight can help you explore your palette.";

export const dimensionNames: Record<Dimension, string> = {
  hue: "Undertone",
  value: "Depth",
  chroma: "Clarity",
  contrast: "Contrast",
};

export const leanWords: Record<Exclude<Lean, "balanced">, string> = {
  warm: "warm",
  cool: "cool",
  light: "light",
  deep: "deep",
  soft: "soft",
  bright: "bright",
  low: "low contrast",
  high: "high contrast",
};

/** For "X rather than Y: your answers leaned …". */
export const leanComparatives: Record<Exclude<Lean, "balanced">, string> = {
  warm: "warmer",
  cool: "cooler",
  light: "lighter",
  deep: "deeper",
  soft: "softer and more muted",
  bright: "brighter and clearer",
  low: "towards lower contrast",
  high: "towards higher contrast",
};

/** Short names for questions, used in "Based mainly on …". */
export const questionShortNames: Record<string, string> = {
  hair_colour: "your hair color",
  eye_colour: "your eye color",
  skin_undertone: "your skin undertone",
  contrast: "your contrast",
  overall_depth: "your overall coloring",
  warm_cool_set: "color comparison 1",
  bright_muted_set: "color comparison 2",
  eye_pattern: "your eye pattern",
  light_deep_set: "color comparison 3",
  black_vs_soft_dark: "the dark color comparison",
  white_vs_cream: "the light color comparison",
  lips_cheeks: "your lip and cheek color",
  saturated_colours: "saturated colors",
  metal_comparison: "the metal comparison",
  followup_hue: "an extra comparison",
  followup_value: "an extra comparison",
  followup_chroma: "an extra comparison",
  followup_contrast: "an extra comparison",
};

/**
 * Display-only context for questions that build on the one before (the
 * question text itself is assessment data and is unchanged).
 */
export const questionContext: Record<string, string> = {
  overall_depth: "Use the same black-and-white photo as the previous question.",
};
