import type { Answers } from "@/lib/assessment";
import { comprehensiveQuestionIds, quickQuestionIds } from "@/lib/assessment";
import type { SeasonSlug } from "@/lib/seasons";

/**
 * SYNTHETIC answer sets. They test that the rules behave as designed; they say
 * nothing about real-world accuracy.
 *
 * `canonical` sets describe a typical member of each season, written from the
 * palette guides (src/lib/data/paletteDetails.ts). They were written before
 * the engine was run and have not been edited to make results pass.
 */
export const canonical: Record<SeasonSlug, Answers> = {
  "light-spring": {
    hair_colour: "light_golden_blonde", eye_colour: "blue_green", skin_undertone: "golden", contrast: "low",
    overall_depth: "light", warm_cool_set: "warm", bright_muted_set: "bright", eye_pattern: "between",
    light_deep_set: "light", black_vs_soft_dark: "softer", white_vs_cream: "cream", lips_cheeks: "peach",
    saturated_colours: "fine", metal_comparison: "gold",
  },
  "warm-spring": {
    hair_colour: "copper", eye_colour: "amber_light_brown", skin_undertone: "golden", contrast: "medium",
    overall_depth: "light", warm_cool_set: "warm", bright_muted_set: "bright", eye_pattern: "clear",
    light_deep_set: "no_difference", black_vs_soft_dark: "softer", white_vs_cream: "cream", lips_cheeks: "peach",
    saturated_colours: "vibrant", metal_comparison: "gold",
  },
  "clear-spring": {
    hair_colour: "medium_warm_brown", eye_colour: "green", skin_undertone: "golden", contrast: "high",
    overall_depth: "medium", warm_cool_set: "warm", bright_muted_set: "bright", eye_pattern: "clear",
    light_deep_set: "no_difference", black_vs_soft_dark: "black", white_vs_cream: "no_difference", lips_cheeks: "peach",
    saturated_colours: "vibrant", metal_comparison: "no_difference",
  },
  "light-summer": {
    hair_colour: "light_ash_blonde", eye_colour: "icy_blue_grey", skin_undertone: "pink", contrast: "low",
    overall_depth: "light", warm_cool_set: "cool", bright_muted_set: "no_difference", eye_pattern: "between",
    light_deep_set: "light", black_vs_soft_dark: "softer", white_vs_cream: "no_difference", lips_cheeks: "rosy",
    saturated_colours: "fine", metal_comparison: "silver",
  },
  "cool-summer": {
    hair_colour: "dark_ash_blonde", eye_colour: "blue_green", skin_undertone: "pink", contrast: "medium",
    overall_depth: "medium", warm_cool_set: "cool", bright_muted_set: "muted", eye_pattern: "between",
    light_deep_set: "no_difference", black_vs_soft_dark: "softer", white_vs_cream: "white", lips_cheeks: "rosy",
    saturated_colours: "fine", metal_comparison: "silver",
  },
  "soft-summer": {
    hair_colour: "medium_ash_brown", eye_colour: "green", skin_undertone: "neutral", contrast: "low",
    overall_depth: "medium", warm_cool_set: "cool", bright_muted_set: "muted", eye_pattern: "blended",
    light_deep_set: "no_difference", black_vs_soft_dark: "softer", white_vs_cream: "no_difference", lips_cheeks: "rosy",
    saturated_colours: "overpowered", metal_comparison: "silver",
  },
  "soft-autumn": {
    hair_colour: "medium_warm_brown", eye_colour: "hazel", skin_undertone: "neutral", contrast: "low",
    overall_depth: "medium", warm_cool_set: "warm", bright_muted_set: "muted", eye_pattern: "blended",
    light_deep_set: "no_difference", black_vs_soft_dark: "softer", white_vs_cream: "cream", lips_cheeks: "neutral",
    saturated_colours: "overpowered", metal_comparison: "gold",
  },
  "warm-autumn": {
    hair_colour: "auburn", eye_colour: "amber_light_brown", skin_undertone: "golden", contrast: "medium",
    overall_depth: "medium", warm_cool_set: "warm", bright_muted_set: "muted", eye_pattern: "between",
    light_deep_set: "no_difference", black_vs_soft_dark: "softer", white_vs_cream: "cream", lips_cheeks: "peach",
    saturated_colours: "fine", metal_comparison: "gold",
  },
  "deep-autumn": {
    hair_colour: "dark_brown", eye_colour: "dark_brown", skin_undertone: "golden", contrast: "medium",
    overall_depth: "deep", warm_cool_set: "warm", bright_muted_set: "no_difference", eye_pattern: "between",
    light_deep_set: "deep", black_vs_soft_dark: "no_difference", white_vs_cream: "cream", lips_cheeks: "neutral",
    saturated_colours: "fine", metal_comparison: "gold",
  },
  "deep-winter": {
    hair_colour: "black", eye_colour: "dark_brown", skin_undertone: "neutral", contrast: "high",
    overall_depth: "deep", warm_cool_set: "cool", bright_muted_set: "bright", eye_pattern: "between",
    light_deep_set: "deep", black_vs_soft_dark: "black", white_vs_cream: "white", lips_cheeks: "rosy",
    saturated_colours: "fine", metal_comparison: "silver",
  },
  "cool-winter": {
    hair_colour: "dark_brown", eye_colour: "icy_blue_grey", skin_undertone: "pink", contrast: "high",
    overall_depth: "medium", warm_cool_set: "cool", bright_muted_set: "bright", eye_pattern: "clear",
    light_deep_set: "no_difference", black_vs_soft_dark: "black", white_vs_cream: "white", lips_cheeks: "rosy",
    saturated_colours: "fine", metal_comparison: "silver",
  },
  "clear-winter": {
    hair_colour: "black", eye_colour: "blue_green", skin_undertone: "neutral", contrast: "high",
    overall_depth: "medium", warm_cool_set: "cool", bright_muted_set: "bright", eye_pattern: "clear",
    light_deep_set: "no_difference", black_vs_soft_dark: "black", white_vs_cream: "white", lips_cheeks: "neutral",
    saturated_colours: "vibrant", metal_comparison: "silver",
  },
};

export function pick(answers: Answers, ids: readonly string[]): Answers {
  return Object.fromEntries(ids.filter((id) => id in answers).map((id) => [id, answers[id]]));
}

export const quick = (answers: Answers) => pick(answers, quickQuestionIds);
export const comprehensive = (answers: Answers) => pick(answers, comprehensiveQuestionIds);

/**
 * Non-idealised answer sets: hedged, partly unsure or partly contradictory,
 * as real people answer. `acceptable` lists every season a reasonable
 * stylist could suggest for that description. Written before running the
 * engine. The test requires the engine's suggestion set (primary, tied or
 * alternatives) to overlap `acceptable` and never to contain a season from
 * `implausible`.
 */
export const mixed: {
  name: string;
  answers: Answers;
  acceptable: SeasonSlug[];
  implausible: SeasonSlug[];
}[] = [
  {
    name: "soft summer who is unsure about undertone and hair",
    answers: {
      hair_colour: "not_sure", eye_colour: "icy_blue_grey", skin_undertone: "not_sure", contrast: "low",
      overall_depth: "medium", warm_cool_set: "cool", bright_muted_set: "muted", eye_pattern: "blended",
      light_deep_set: "not_sure", black_vs_soft_dark: "softer", white_vs_cream: "not_sure", lips_cheeks: "rosy",
      saturated_colours: "overpowered", metal_comparison: "no_difference",
    },
    acceptable: ["soft-summer", "cool-summer", "soft-autumn"],
    implausible: ["clear-winter", "clear-spring", "warm-spring", "deep-winter"],
  },
  {
    name: "warm autumn with one cool-looking answer",
    answers: {
      hair_colour: "auburn", eye_colour: "hazel", skin_undertone: "golden", contrast: "medium",
      overall_depth: "medium", warm_cool_set: "warm", bright_muted_set: "muted", eye_pattern: "blended",
      light_deep_set: "no_difference", black_vs_soft_dark: "softer", white_vs_cream: "white", lips_cheeks: "peach",
      saturated_colours: "fine", metal_comparison: "gold",
    },
    acceptable: ["warm-autumn", "soft-autumn", "deep-autumn"],
    implausible: ["light-summer", "cool-summer", "cool-winter", "clear-winter"],
  },
  {
    name: "deep winter with olive undertone and no hair answer",
    answers: {
      hair_colour: "not_sure", eye_colour: "dark_brown", skin_undertone: "olive", contrast: "high",
      overall_depth: "deep", warm_cool_set: "cool", bright_muted_set: "bright", eye_pattern: "not_sure",
      light_deep_set: "deep", black_vs_soft_dark: "black", white_vs_cream: "white", lips_cheeks: "not_sure",
      saturated_colours: "fine", metal_comparison: "silver",
    },
    acceptable: ["deep-winter", "cool-winter", "clear-winter"],
    implausible: ["light-spring", "light-summer", "soft-autumn", "soft-summer"],
  },
  {
    name: "light spring who finds comparisons hard",
    answers: {
      hair_colour: "light_golden_blonde", eye_colour: "blue_green", skin_undertone: "golden", contrast: "low",
      overall_depth: "light", warm_cool_set: "not_sure", bright_muted_set: "not_sure", eye_pattern: "not_sure",
      light_deep_set: "light", black_vs_soft_dark: "softer", white_vs_cream: "not_sure", lips_cheeks: "peach",
      saturated_colours: "not_sure", metal_comparison: "not_sure",
    },
    acceptable: ["light-spring", "warm-spring", "light-summer"],
    implausible: ["deep-autumn", "deep-winter", "cool-winter", "clear-winter"],
  },
  {
    name: "clear spring with medium contrast",
    answers: {
      hair_colour: "light_golden_brown", eye_colour: "green", skin_undertone: "neutral", contrast: "medium",
      overall_depth: "medium", warm_cool_set: "warm", bright_muted_set: "bright", eye_pattern: "clear",
      light_deep_set: "no_difference", black_vs_soft_dark: "no_difference", white_vs_cream: "no_difference",
      lips_cheeks: "peach", saturated_colours: "vibrant", metal_comparison: "gold",
    },
    acceptable: ["clear-spring", "warm-spring", "clear-winter"],
    implausible: ["soft-summer", "soft-autumn", "light-summer", "deep-autumn"],
  },
  {
    name: "cool summer who sees no difference in most comparisons",
    answers: {
      hair_colour: "dark_ash_blonde", eye_colour: "icy_blue_grey", skin_undertone: "pink", contrast: "medium",
      overall_depth: "medium", warm_cool_set: "cool", bright_muted_set: "no_difference", eye_pattern: "between",
      light_deep_set: "no_difference", black_vs_soft_dark: "no_difference", white_vs_cream: "no_difference",
      lips_cheeks: "rosy", saturated_colours: "fine", metal_comparison: "silver",
    },
    acceptable: ["cool-summer", "light-summer", "soft-summer", "cool-winter"],
    implausible: ["warm-spring", "warm-autumn", "deep-autumn", "clear-spring"],
  },
];
