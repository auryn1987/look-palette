/**
 * EXTENDED GARMENT REFERENCES: PROPOSAL, pending owner review (2026-12-05).
 *
 * Extra reference colours used only by the garment matcher, in addition to
 * each season's 15 display swatches (bestColors + bestNeutrals). They do not
 * change the palette guides, which keep their 15 swatches, and they do not
 * touch the assessment's classification.
 *
 * These are CURATED REFERENCES: colours a stylist would expect in the
 * season's wardrobe, chosen from the standard 12-season descriptions.
 * They are NOT validated real-garment matches. Nothing here has been checked
 * against real garments or by a colour analyst.
 *
 * Rules for additions:
 * - Small and targeted: at most 8 per season, mostly wardrobe neutrals and
 *   classic garment colours missing from the display swatches.
 * - Every entry says why it is there.
 * - Nothing was tuned against the evaluation catalogue's results.
 */

import type { SeasonSlug } from "@/lib/seasons";

export interface GarmentReference {
  hex: string;
  name: string;
  kind: "neutral" | "colour";
  why: string;
}

export const garmentReferenceVersion = "2026-12-05.proposal-1";

const r = (hex: string, name: string, kind: GarmentReference["kind"], why: string): GarmentReference => ({
  hex,
  name,
  kind,
  why,
});

export const garmentReferences: Record<SeasonSlug, GarmentReference[]> = {
  "light-spring": [
    r("#d1a675", "light camel", "neutral", "Light warm outerwear and knit neutral."),
    r("#e2c49a", "golden beige", "neutral", "Light warm trouser and knit neutral."),
    r("#c9bfae", "light warm grey", "neutral", "A grey that keeps the season's warmth."),
    r("#4d6896", "light clear navy", "neutral", "Spring's lighter, brighter alternative to navy."),
    r("#64cdc4", "warm aqua", "colour", "Classic light-spring blue-green."),
    r("#f7a48e", "light salmon", "colour", "Warm light pink between peach and coral."),
  ],
  "light-summer": [
    r("#5b6b8a", "light grey-navy", "neutral", "Summer's soft, light take on navy."),
    r("#c7cbd1", "cool light grey", "neutral", "Everyday cool grey."),
    r("#9a9ea6", "cool mid grey", "neutral", "Deeper cool grey for trousers and coats."),
    r("#d8c0bc", "rose beige", "neutral", "Cool-leaning beige."),
    r("#a7c4e0", "powder blue", "colour", "Classic light-summer blue."),
    r("#c3b5dc", "soft lavender", "colour", "Light cool purple."),
  ],
  "cool-summer": [
    r("#34425f", "soft navy", "neutral", "Muted cool navy for tailoring."),
    r("#4f5663", "blue charcoal", "neutral", "Cool dark grey."),
    r("#a3a8b0", "cool grey", "neutral", "Everyday cool grey."),
    r("#eceae8", "soft white", "neutral", "Cool white without glare."),
    r("#6b7fa3", "slate blue", "colour", "Muted cool mid blue."),
    r("#b04d72", "soft raspberry", "colour", "Cool berry accent."),
  ],
  "soft-summer": [
    r("#4a4c52", "soft charcoal", "neutral", "The season's darkest everyday neutral."),
    r("#3e4a63", "soft navy", "neutral", "Greyed navy for tailoring."),
    r("#8e8580", "mushroom taupe", "neutral", "Cool greyed brown."),
    r("#ebe8e1", "soft white", "neutral", "Greyed white."),
    r("#95a38c", "sage", "colour", "Greyed cool green."),
    r("#5e8c8a", "dusty teal", "colour", "Muted blue-green."),
    r("#a8818a", "dusty rose-mauve", "colour", "Greyed cool pink."),
  ],
  "soft-autumn": [
    r("#b8946a", "soft camel", "neutral", "Muted warm outerwear neutral."),
    r("#7a5c46", "medium brown", "neutral", "Muted warm brown."),
    r("#9a8a76", "warm taupe", "neutral", "Greyed warm neutral."),
    r("#efe3cb", "soft cream", "neutral", "Muted warm white."),
    r("#7d7a52", "soft olive", "colour", "Greyed warm green."),
    r("#4f8580", "muted teal", "colour", "Soft warm-leaning blue-green."),
    r("#d9917a", "muted salmon", "colour", "Soft warm pink-orange."),
  ],
  "warm-autumn": [
    r("#4e3324", "chocolate", "neutral", "Warm dark neutral used instead of black."),
    r("#b98d5b", "camel", "neutral", "Classic warm outerwear neutral."),
    r("#f0e2c2", "cream", "neutral", "Warm white."),
    r("#6e6a34", "olive", "colour", "Fills the olive gap in the display swatches."),
    r("#a8532d", "rust", "colour", "Fills the rust gap in the display swatches."),
    r("#c5952e", "mustard", "colour", "Muted golden yellow."),
    r("#9a4632", "brick", "colour", "Muted warm red."),
    r("#4f6038", "moss", "colour", "Muted warm dark green."),
  ],
  "deep-autumn": [
    r("#3d2a20", "dark chocolate", "neutral", "Warm near-black."),
    r("#a98052", "deep camel", "neutral", "Richer camel."),
    r("#ede0c4", "cream", "neutral", "Warm white."),
    r("#504d2a", "dark olive", "colour", "Deep warm green."),
    r("#8e3f22", "deep rust", "colour", "Deep warm orange-brown."),
    r("#2f4a35", "forest", "colour", "Deep warm green."),
    r("#1d5856", "deep teal", "colour", "Deep blue-green."),
  ],
  "deep-winter": [
    r("#1b2340", "navy", "neutral", "Classic deep cool neutral."),
    r("#33353b", "charcoal", "neutral", "Cool dark grey."),
    r("#f9f9f9", "optic white", "neutral", "Crisp white."),
    r("#00684f", "deep emerald", "colour", "Deep cool green."),
    r("#6a1b35", "cool burgundy", "colour", "Deep blue-red."),
  ],
  "cool-winter": [
    r("#1c2744", "navy", "neutral", "Fills the navy gap in the display swatches."),
    r("#3a3d44", "charcoal", "neutral", "Cool dark grey."),
    r("#dde1e8", "icy grey", "neutral", "Very light cool grey."),
    r("#fafafa", "optic white", "neutral", "Crisp white."),
    r("#009a74", "emerald", "colour", "Clear cool green."),
    r("#7b1e45", "berry", "colour", "Deep cool red-purple."),
  ],
  "clear-winter": [
    r("#1a2550", "bright navy", "neutral", "Clear deep navy."),
    r("#383b42", "charcoal", "neutral", "Cool dark grey."),
    r("#fafafa", "optic white", "neutral", "Crisp white."),
    r("#d6e4f2", "icy blue", "colour", "Clear icy pastel."),
    r("#00946b", "emerald", "colour", "Clear cool green."),
  ],
  "clear-spring": [
    r("#22356e", "clear navy", "neutral", "Bright navy for contrast."),
    r("#c79a5e", "golden camel", "neutral", "Clear warm neutral."),
    r("#cfcac0", "light warm grey", "neutral", "A light grey that keeps the season's warmth."),
    r("#8a5a2e", "golden brown", "neutral", "Clear warm brown."),
  ],
  "warm-spring": [
    r("#c8975a", "camel", "neutral", "Warm light outerwear neutral."),
    r("#8c5a2b", "golden brown", "neutral", "Warm brown instead of black."),
    r("#f5ebd3", "ivory", "neutral", "Warm white."),
    r("#b8a47a", "warm khaki", "neutral", "Warm trouser neutral."),
  ],
};
