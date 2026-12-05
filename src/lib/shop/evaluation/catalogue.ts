/**
 * EVALUATION CATALOGUE: synthetic garment colours with expected outcomes.
 *
 * Purpose: measure false positives and false negatives of the garment
 * matcher. These are not real products, and the results are not a measure of
 * real-world accuracy.
 *
 * How the expectations were produced (record, 2026-12-05):
 * - The colours were picked as typical retail garment colours, independently
 *   of the palette swatches and of the extended references.
 * - The expectations were written from standard 12-season descriptions
 *   (temperature, depth, clarity) BEFORE the matcher was run on them, and
 *   were not changed after seeing its output.
 * - They are one reviewer's judgement (Claude, the same author as the
 *   references), so they are NOT independent. The owner, or a colour analyst,
 *   must review them before any figure is quoted.
 *
 * Seasons evaluated: four that contrast on every axis.
 *   Light Spring (light, warm) · Soft Summer (soft, cool) ·
 *   Warm Autumn (warm, muted) · Cool Winter (cool, deep, clear)
 *
 * Expected values: "yes" (should be recommended), "no" (should not), "unsure"
 * (reasonable people disagree; reported separately, not scored).
 */

/**
 * Version of the expectations below. They are frozen: tests pin a hash of
 * every label, so a change cannot happen silently. To revise labels, add a
 * new versioned set (keep this one) and record who reviewed it and when,
 * and whether the matcher's output had been seen. Never edit v1 in place.
 */
export const expectationsVersion = {
  id: "v1",
  date: "2026-12-05",
  author: "Claude (same author as the proposed references; not independent)",
  committedBeforeFirstRun: "051c710 (originally 69b1973 before a rebase)",
} as const;

export const evaluationSeasons = ["light-spring", "soft-summer", "warm-autumn", "cool-winter"] as const;
export type EvaluationSeason = (typeof evaluationSeasons)[number];
export type Expectation = "yes" | "no" | "unsure";

export type EvaluationKind = "neutral" | "near-neutral" | "colour" | "boundary" | "multi-colour";

export interface EvaluationVariant {
  id: string;
  /** Parent product, so several colourways of one product can be compared. */
  parent: string;
  name: string;
  kind: EvaluationKind;
  colours: { hex: string; coverage: number }[];
  /** Light Spring, Soft Summer, Warm Autumn, Cool Winter. */
  expected: Record<EvaluationSeason, Expectation>;
  note?: string;
}

type Row = [
  id: string,
  parent: string,
  name: string,
  kind: EvaluationKind,
  colours: string | [string, number][],
  expected: `${"y" | "n" | "?"}${"y" | "n" | "?"}${"y" | "n" | "?"}${"y" | "n" | "?"}`,
  note?: string,
];

const code = { y: "yes", n: "no", "?": "unsure" } as const;

// expected: Light Spring, Soft Summer, Warm Autumn, Cool Winter
const rows: Row[] = [
  // Wardrobe neutrals (one parent: a crew sweater sold in 12 colourways)
  ["jet-black", "crew-sweater", "Jet Black", "neutral", "#0b0b0c", "nnny"],
  ["classic-navy", "crew-sweater", "Classic Navy", "neutral", "#1c2541", "n?ny", "The Winter navy gap"],
  ["soft-navy", "crew-sweater", "Soft Slate Navy", "near-neutral", "#3a4660", "nyn?"],
  ["optic-white", "crew-sweater", "Optic White", "neutral", "#fbfbfb", "nnny"],
  ["ivory", "crew-sweater", "Ivory", "near-neutral", "#f4ecd6", "y?yn"],
  ["soft-white", "crew-sweater", "Cool Soft White", "neutral", "#ecebe6", "?yn?"],
  ["charcoal", "crew-sweater", "Charcoal", "neutral", "#3c3f45", "nyny"],
  ["heather-grey", "crew-sweater", "Heather Grey", "neutral", "#8e9094", "nyn?"],
  ["greige", "crew-sweater", "Greige", "near-neutral", "#a59d90", "?y?n"],
  ["camel", "crew-sweater", "Camel", "near-neutral", "#c19a6b", "ynyn"],
  ["chocolate", "crew-sweater", "Chocolate", "near-neutral", "#4b3123", "nnyn"],
  ["cocoa", "crew-sweater", "Cocoa", "near-neutral", "#7a5a44", "n?yn"],
  ["olive", "chino", "Olive", "colour", "#6b6a35", "nnyn", "The Warm Autumn olive gap"],
  ["khaki-stone", "chino", "Stone Khaki", "near-neutral", "#c4b89a", "??yn"],
  ["cool-taupe", "chino", "Cool Taupe", "near-neutral", "#8c8279", "ny?n"],
  ["icy-grey", "chino", "Icy Grey", "neutral", "#dfe2e8", "n?ny"],

  // Clear colour cases (one parent: a T-shirt in many colours)
  ["rust", "tee", "Rust", "colour", "#a5502c", "nnyn", "The Warm Autumn rust gap"],
  ["pumpkin", "tee", "Pumpkin", "colour", "#d4712a", "?nyn"],
  ["mustard", "tee", "Mustard", "colour", "#c8992b", "nnyn"],
  ["teal", "tee", "Teal", "colour", "#1f7f7c", "n?y?"],
  ["emerald", "tee", "Emerald", "colour", "#00966e", "nn?y"],
  ["royal-blue", "tee", "Royal Blue", "colour", "#2450b5", "nnny"],
  ["icy-pink", "tee", "Icy Pink", "colour", "#f1dce6", "n?ny"],
  ["fuchsia", "tee", "Fuchsia", "colour", "#cf1f7d", "nnny"],
  ["cherry", "tee", "Cherry Red", "colour", "#c1173a", "nnny"],
  ["tomato", "tee", "Tomato Red", "colour", "#d9452b", "?nyn"],
  ["coral", "tee", "Warm Coral", "colour", "#f0765f", "yn?n"],
  ["peach", "tee", "Peach", "colour", "#f7b591", "yn?n"],
  ["light-aqua", "tee", "Light Aqua", "colour", "#7fd1cf", "ynnn"],
  ["butter", "tee", "Butter Yellow", "colour", "#f6df8e", "ynnn"],
  ["dusty-rose", "blouse", "Dusty Rose", "colour", "#c08e93", "nynn"],
  ["mauve", "blouse", "Mauve", "colour", "#9b7b8e", "nynn"],
  ["sage", "blouse", "Sage", "colour", "#9aa88f", "ny?n"],
  ["slate-blue", "blouse", "Slate Blue", "colour", "#6c829f", "nynn"],
  ["neon-green", "blouse", "Neon Green", "colour", "#39ff14", "nnnn"],
  ["neon-orange", "blouse", "Neon Orange", "colour", "#ff5f1f", "nnnn"],
  ["brick", "blouse", "Brick", "colour", "#9b4535", "nnyn"],

  // Boundary cases: reasonable people disagree, or a near miss
  ["powder-blue", "shirt", "Powder Blue", "boundary", "#a9c6e3", "??nn"],
  ["lavender", "shirt", "Lavender", "boundary", "#b8a7d4", "n?n?"],
  ["forest", "shirt", "Forest Green", "boundary", "#2c5a3f", "nn??"],
  ["burgundy", "shirt", "Burgundy", "boundary", "#6c1d33", "n?n?"],
  ["off-black", "shirt", "Soft Black", "boundary", "#2a2826", "n???"],

  // Multi-colour garments
  ["navy-white-stripe", "breton", "Navy / White stripe", "multi-colour", [["#1c2541", 0.6], ["#fbfbfb", 0.4]], "nnny"],
  ["cream-rust-stripe", "breton", "Cream / Rust stripe", "multi-colour", [["#f4ecd6", 0.55], ["#a5502c", 0.45]], "nnyn"],
  ["black-camel-block", "breton", "Black / Camel colour-block", "multi-colour", [["#0b0b0c", 0.5], ["#c19a6b", 0.5]], "nnnn", "Each half fails one season"],
  ["floral-print", "dress", "Floral print", "multi-colour", [["#f0765f", 0.3], ["#9aa88f", 0.3], ["#f4ecd6", 0.25], ["#1c2541", 0.15]], "????", "No dominant colour: should go to review"],
  ["ivory-black-buttons", "dress", "Ivory with black buttons", "multi-colour", [["#f4ecd6", 0.93], ["#0b0b0c", 0.07]], "y?yn", "Buttons below the 15% threshold"],
];

export const evaluationCatalogue: EvaluationVariant[] = rows.map(([id, parent, name, kind, colours, expected, note]) => ({
  id,
  parent,
  name,
  kind,
  colours: typeof colours === "string" ? [{ hex: colours, coverage: 1 }] : colours.map(([hex, coverage]) => ({ hex, coverage })),
  expected: {
    "light-spring": code[expected[0] as "y"],
    "soft-summer": code[expected[1] as "y"],
    "warm-autumn": code[expected[2] as "y"],
    "cool-winter": code[expected[3] as "y"],
  },
  note,
}));
