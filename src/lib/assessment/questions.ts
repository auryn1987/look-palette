import type { AnswerOption, Dimension, Evidence, Question } from "./types";

/**
 * Question bank for the 12-season self-assessment. See
 * docs/SEASONAL-ASSESSMENT-SPEC.md, section 5, for the rationale behind each
 * mapping. Wording here is functional; T5 owns the final copy and visuals.
 *
 * Evidence weights (never season-specific):
 *   1   direct observation or side-by-side comparison
 *   0.7 secondary signal of a feature (hair warmth)
 *   0.5 weaker secondary signal (eye warmth, eye pattern → contrast, …)
 */

export const NOT_SURE = "not_sure";

const notSure: AnswerOption = { id: NOT_SURE, label: "Not sure", evidence: [] };

function e(dimension: Dimension, direction: number, weight: Evidence["weight"] = 1): Evidence {
  return { dimension, direction, weight };
}

function hair(id: string, label: string, value: number, hue: number): AnswerOption {
  return { id, label, evidence: [e("value", value), e("hue", hue, 0.7)] };
}

function eyes(id: string, label: string, value: number, hue: number): AnswerOption {
  return { id, label, evidence: [e("value", value, 0.7), e("hue", hue, 0.5)] };
}

/** A two-sided comparison on one dimension, plus "no difference" and "not sure". */
function comparison(
  dimension: Dimension,
  negative: [id: string, label: string],
  positive: [id: string, label: string],
): AnswerOption[] {
  return [
    { id: negative[0], label: negative[1], evidence: [e(dimension, -1)] },
    { id: positive[0], label: positive[1], evidence: [e(dimension, 1)] },
    { id: "no_difference", label: "No visible difference", evidence: [e(dimension, 0)] },
    notSure,
  ];
}

const compareText = "Which set makes your skin look clearer and more even?";
const followUpText = "One more comparison: which makes your skin look clearer and more even?";

const comparisonHelp =
  "Best in natural daylight, without makeup, holding fabric in these colors near your face. Using your phone screen in a mirror also works, but on-screen colors are approximate. Choose the set that makes your skin look clearer and more even.";

export const questions: readonly Question[] = [
  // ── Quick (Q1–Q7) ──────────────────────────────────────────────────────
  {
    id: "hair_colour",
    stage: "quick",
    kind: "observation",
    text: "What is your natural hair color?",
    help: "Look at the roots, or think of your color before graying or dyeing.",
    options: [
      hair("light_ash_blonde", "Light ash blonde", -0.9, -0.5),
      hair("light_golden_blonde", "Light golden or strawberry blonde", -0.9, 0.6),
      hair("dark_ash_blonde", "Dark ash blonde or light ash brown", -0.4, -0.5),
      hair("light_golden_brown", "Light golden brown", -0.4, 0.5),
      hair("medium_ash_brown", "Medium ash brown", 0.1, -0.4),
      hair("medium_warm_brown", "Medium warm or chestnut brown", 0.1, 0.4),
      hair("copper", "Copper or red", -0.2, 1),
      hair("auburn", "Auburn", 0.4, 0.8),
      hair("dark_brown", "Dark brown", 0.7, 0),
      hair("black", "Black", 1, 0),
      { id: "grey_white", label: "Grey, silver or white", evidence: [] },
      notSure,
    ],
  },
  {
    id: "eye_colour",
    stage: "quick",
    kind: "observation",
    text: "What color are your eyes?",
    options: [
      eyes("icy_blue_grey", "Light or icy blue, or grey", -0.6, -0.6),
      eyes("blue_green", "Blue-green or teal", -0.3, -0.2),
      eyes("green", "Green", -0.2, 0),
      eyes("hazel", "Hazel (green, gold and brown)", 0, 0.4),
      eyes("amber_light_brown", "Amber or light golden brown", 0.2, 0.7),
      eyes("medium_brown", "Medium brown", 0.4, 0),
      eyes("dark_brown", "Dark or black-brown", 0.9, 0),
      notSure,
    ],
  },
  {
    id: "skin_undertone",
    stage: "quick",
    kind: "observation",
    text: "In daylight, which undertone do you see in your skin?",
    help: "Look at your jawline or inner arm without makeup. Undertone is separate from how light or deep your skin is.",
    options: [
      { id: "pink", label: "Pink or rosy", evidence: [e("hue", -1)] },
      { id: "golden", label: "Golden or peach", evidence: [e("hue", 1)] },
      { id: "neutral", label: "A mix of both", evidence: [e("hue", 0)] },
      // Olive does not sit on the warm/cool axis: no hue evidence, flagged.
      { id: "olive", label: "Olive (greenish or grey-beige)", evidence: [], flags: ["ambiguousUndertone"] },
      notSure,
    ],
  },
  {
    id: "contrast",
    stage: "quick",
    kind: "observation",
    text: "How much do your hair, eyes and skin contrast with each other?",
    help: "Tip: view a photo of yourself in black and white on your phone. Nothing is uploaded.",
    options: [
      { id: "low", label: "Low: they blend together", evidence: [e("contrast", -1)] },
      { id: "medium", label: "Medium", evidence: [e("contrast", 0)] },
      { id: "high", label: "High: hair or eyes stand out strongly", evidence: [e("contrast", 1)] },
      notSure,
    ],
  },
  {
    id: "overall_depth",
    stage: "quick",
    kind: "observation",
    text: "In that black-and-white view, how light or deep is your coloring overall?",
    help: "Judge hair, eyes and skin together, not skin alone.",
    options: [
      { id: "light", label: "Light", evidence: [e("value", -1)] },
      { id: "medium", label: "Medium", evidence: [e("value", 0)] },
      { id: "deep", label: "Deep", evidence: [e("value", 1)] },
      notSure,
    ],
  },
  {
    id: "warm_cool_set",
    stage: "quick",
    kind: "comparison",
    text: compareText,
    help: comparisonHelp,
    options: comparison("hue", ["cool", "Rose, blue-grey and teal green"], ["warm", "Coral, camel and moss green"]),
  },
  {
    id: "bright_muted_set",
    stage: "quick",
    kind: "comparison",
    text: compareText,
    help: comparisonHelp,
    options: comparison("chroma", ["muted", "Brick, dusty blue and sage"], ["bright", "Clear red, cobalt and clear green"]),
  },

  // ── Comprehensive additions (Q8–Q14) ───────────────────────────────────
  {
    id: "eye_pattern",
    stage: "comprehensive",
    kind: "observation",
    text: "How would you describe the pattern of your eyes?",
    options: [
      {
        id: "clear",
        label: "Clear and distinct, like a gemstone, often with a defined outer ring",
        evidence: [e("chroma", 0.8), e("contrast", 0.3, 0.5)],
      },
      { id: "blended", label: "Soft and blended, with several tones", evidence: [e("chroma", -0.8)] },
      { id: "between", label: "Somewhere in between", evidence: [e("chroma", 0)] },
      notSure,
    ],
  },
  {
    id: "light_deep_set",
    stage: "comprehensive",
    kind: "comparison",
    text: compareText,
    help: comparisonHelp,
    options: comparison("value", ["light", "Pale pink, blue and green"], ["deep", "Deep rose, blue and green"]),
  },
  {
    id: "black_vs_soft_dark",
    stage: "comprehensive",
    kind: "comparison",
    text: "Which dark color looks better near your face?",
    help: comparisonHelp,
    options: [
      { id: "black", label: "Pure black", evidence: [e("contrast", 1), e("chroma", 0.5, 0.5)] },
      {
        id: "softer",
        label: "Charcoal",
        evidence: [e("contrast", -0.5), e("chroma", -0.5, 0.5)],
      },
      { id: "no_difference", label: "No visible difference", evidence: [e("contrast", 0)] },
      notSure,
    ],
  },
  {
    id: "white_vs_cream",
    stage: "comprehensive",
    kind: "comparison",
    text: "Which light color looks better near your face?",
    help: comparisonHelp,
    options: [
      { id: "white", label: "Pure white", evidence: [e("hue", -0.7), e("chroma", 0.3, 0.5)] },
      { id: "cream", label: "Cream", evidence: [e("hue", 0.7), e("chroma", -0.2, 0.5)] },
      { id: "no_difference", label: "No visible difference", evidence: [e("hue", 0)] },
      notSure,
    ],
  },
  {
    id: "lips_cheeks",
    stage: "comprehensive",
    kind: "observation",
    text: "Without makeup, what is the natural color of your lips and cheeks?",
    options: [
      { id: "rosy", label: "Rosy, pink or berry", evidence: [e("hue", -0.7)] },
      { id: "peach", label: "Peach or coral", evidence: [e("hue", 0.7)] },
      { id: "neutral", label: "Brownish or neutral", evidence: [e("hue", 0)] },
      notSure,
    ],
  },
  {
    id: "saturated_colours",
    stage: "comprehensive",
    kind: "comparison",
    text: "Hold very saturated colors like these near your face. How do they look?",
    help: comparisonHelp,
    options: [
      { id: "vibrant", label: "I look vibrant", evidence: [e("chroma", 1)] },
      { id: "overpowered", label: "The color overpowers me", evidence: [e("chroma", -1)] },
      { id: "fine", label: "Fine either way", evidence: [e("chroma", 0)] },
      notSure,
    ],
  },
  {
    id: "metal_comparison",
    stage: "comprehensive",
    kind: "comparison",
    text: "Hold a gold-toned and a silver-toned item against your bare skin. Which makes your skin look more even?",
    help: "Jewellery, foil or fabric all work. Judge the effect on your skin, not which you prefer.",
    options: comparison("hue", ["silver", "Silver tone"], ["gold", "Gold tone"]),
  },

  // ── Adaptive follow-ups (at most 3, chosen by nextFollowUp) ────────────
  {
    id: "followup_hue",
    stage: "follow-up",
    kind: "comparison",
    informs: "hue",
    text: followUpText,
    help: comparisonHelp,
    options: comparison("hue", ["rose", "Rose pink"], ["peach", "Peach pink"]),
  },
  {
    id: "followup_value",
    stage: "follow-up",
    kind: "comparison",
    informs: "value",
    text: followUpText,
    help: comparisonHelp,
    options: comparison("value", ["pastel", "Pastel blue"], ["navy", "Navy"]),
  },
  {
    id: "followup_chroma",
    stage: "follow-up",
    kind: "comparison",
    informs: "chroma",
    text: followUpText,
    help: comparisonHelp,
    options: comparison("chroma", ["dusty", "Dusty teal"], ["clear", "Clear teal"]),
  },
  {
    id: "followup_contrast",
    stage: "follow-up",
    kind: "comparison",
    informs: "contrast",
    text: followUpText,
    help: comparisonHelp,
    options: comparison("contrast", ["tonal", "Tonal outfit"], ["black_white", "Black and white"]),
  },
];

export const quickQuestionIds = questions
  .filter((question) => question.stage === "quick")
  .map((question) => question.id);

export const comprehensiveQuestionIds = questions
  .filter((question) => question.stage !== "follow-up")
  .map((question) => question.id);

export const followUpQuestionIds = questions
  .filter((question) => question.stage === "follow-up")
  .map((question) => question.id);

export const MAX_FOLLOW_UPS = 3;

export function getQuestion(id: string) {
  return questions.find((question) => question.id === id);
}
