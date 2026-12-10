import type { SeasonSlug } from "@/lib/seasons";

/**
 * The introduction in each palette guide's header: the season's defining
 * color characteristics and overall look in 25–35 words. Drawn from the
 * season's description in paletteDetails.ts, without repeating it.
 */
export const paletteIntros: Record<SeasonSlug, string> = {
  "clear-spring":
    "The brightest of the Spring palettes: warm, clear and highly saturated. Clear Spring is at its best in vivid, sunlit shades and crisp contrast, for a look that feels lively, fresh and energetic.",
  "warm-spring":
    "The warmest of the Spring palettes, built on golden undertones. Warm Spring suits clear, sunny colors with a yellow base and a bright finish, for a look that feels cheerful, open and full of warmth.",
  "light-spring":
    "The lightest of the Spring palettes: warm, clear and delicate. Light Spring is flattered by airy pastels with a golden base and gentle contrast, for a look that feels fresh, luminous and springlike.",
  "light-summer":
    "The lightest of the Summer palettes: cool, soft and airy. Light Summer is flattered by pale pastels with a blue base and gentle contrast, for a look that feels calm, romantic and quietly refined.",
  "cool-summer":
    "The coolest of the Summer palettes, with blue-based colors of medium depth and a softened, never harsh, clarity. Cool Summer creates an elegant, composed look that feels polished without being stark.",
  "soft-summer":
    "The most muted of the Summer palettes: cool to neutral, hazy and gently blended. Soft Summer suits dusty, low-contrast shades of medium depth, for a look that feels understated, calm and sophisticated.",
  "soft-autumn":
    "The most muted of the Autumn palettes: warm to neutral, soft and gently blended. Soft Autumn suits earthy, toned-down shades with low contrast, creating a relaxed, natural look that feels effortlessly polished.",
  "warm-autumn":
    "The warmest of the Autumn palettes, rooted in golden and amber undertones. Warm Autumn suits rich, earthy, spice-toned colors of medium depth, for a look that feels grounded, glowing and naturally abundant.",
  "deep-autumn":
    "The deepest of the Autumn palettes: warm, dark and richly saturated. Deep Autumn suits strong, earthy shades with real weight and contrast, creating a look that feels bold, warm and dramatic.",
  "deep-winter":
    "The deepest of the Winter palettes: cool, dark and richly saturated. Deep Winter suits strong, jewel-like shades worn with high contrast, for a look that feels powerful, polished and dramatic.",
  "cool-winter":
    "The coolest of the Winter palettes, with icy, blue-based colors and sharp contrast. Cool Winter suits crisp, clear shades and stark pairings, creating a look that feels striking, modern and sophisticated.",
  "clear-winter":
    "The brightest of the Winter palettes: cool, clear and highly saturated. Clear Winter shines in vivid, jewel-bright shades and bold contrast, for a look that feels dazzling, crisp and confident.",
};
