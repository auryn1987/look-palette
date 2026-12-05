/**
 * SYNTHETIC DEVELOPMENT FIXTURES. Not real products, brands, retailers,
 * prices or stock.
 *
 * They exist to evaluate navigation, layout, categories and variant handling
 * in the preview. Garment colours come from a generic list of common
 * clothing colours, deliberately not copied from the season palettes, so the
 * matcher is exercised on independent input. Some records are edge cases on
 * purpose (see `edgeCaseProductIds`).
 */

import type { ColourEvidence, Product, ProductVariant, ShopCategorySlug } from "./types";

/** Generic clothing colours: name → hex. */
export const fixtureColours = {
  Black: "#1a1a1a",
  Charcoal: "#3b3d42",
  "Heather Grey": "#9a9ca0",
  "Cool Grey": "#b8bcc6",
  "Optic White": "#f8f8f6",
  "Soft White": "#efeee9",
  Ivory: "#f3ecd8",
  Oatmeal: "#d8ccb4",
  Stone: "#bcb3a3",
  Taupe: "#8b7d70",
  Camel: "#b98a55",
  Chocolate: "#4a3326",
  Navy: "#1f2a44",
  Coral: "#f26b5b",
  Peach: "#f6b18f",
  Butter: "#f5dc8a",
  Mint: "#a8dcc0",
  Aqua: "#48c3c9",
  Sky: "#9cc7e8",
  "Powder Pink": "#e8b7c3",
  Lavender: "#b6a6d6",
  "Dusty Rose": "#c48b93",
  Sage: "#9aab8f",
  "Slate Blue": "#6f86a6",
  Mauve: "#9c7a8f",
  Teal: "#1f7a7a",
  Rust: "#a9542f",
  Mustard: "#c99a2e",
  Olive: "#6b6a2f",
  Terracotta: "#c0663f",
  Forest: "#2f5a3e",
  Burgundy: "#6b1f2e",
  Aubergine: "#4a2343",
  Emerald: "#009b6b",
  "Royal Blue": "#2550b8",
  Fuchsia: "#d6247f",
  "True Red": "#d01f2e",
  "Icy Pink": "#f3dfe8",
  Cobalt: "#0047ab",
  Tangerine: "#f58a1f",
  "Kelly Green": "#2fa84f",
  Turquoise: "#00a8b5",
  Plum: "#6e2c5a",
  Denim: "#4a6b8a",
  Moss: "#707a46",
  Pumpkin: "#d9772b",
  Brick: "#9c4a3a",
  Lilac: "#c9b3d9",
  Seafoam: "#9fd3c7",
  Watermelon: "#ef5a6f",
  "Warm Grey": "#a39b8f",
  Cocoa: "#6f5243",
  Periwinkle: "#8c9be0",
  Raspberry: "#b3245a",
  Pine: "#1e4d43",
  "Golden Yellow": "#f2b632",
  Sand: "#d2b48c",
  Cornflower: "#6495ed",
} as const;

export type FixtureColourName = keyof typeof fixtureColours;

const reviewedAt = "2026-12-05";

function solid(name: FixtureColourName): ColourEvidence {
  return { colours: [{ hex: fixtureColours[name], coverage: 1 }], source: "curated", reviewedAt };
}

function slug(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

function product(
  id: string,
  title: string,
  category: ShopCategorySlug,
  colours: (FixtureColourName | [label: string, evidence: ColourEvidence | null])[],
): Product {
  const productId = `fx-${id}`;
  const variants: ProductVariant[] = colours.map((entry) => {
    const [label, colour] = typeof entry === "string" ? [entry, solid(entry)] : entry;
    return {
      id: `${productId}--${slug(label)}`,
      productId,
      merchantColourName: label,
      options: { Color: label },
      colour,
    };
  });
  return { provider: "fixtures", id: productId, title, brand: "Sample Brand", category, variants, synthetic: true };
}

export const fixtureProducts: Product[] = [
  // Tops
  product("crew-tee", "Sample Crew-Neck Tee", "tops", [
    "Optic White", "Soft White", "Ivory", "Black", "Navy", "Coral", "Peach", "Sky", "Lavender", "Sage", "Rust", "Teal", "Fuchsia", "Emerald", "Powder Pink", "Golden Yellow",
  ]),
  product("silk-blouse", "Sample Relaxed Silk Blouse", "tops", [
    "Ivory", "Icy Pink", "Butter", "Dusty Rose", "Slate Blue", "Mauve", "Cobalt", "Burgundy", "Forest", "Camel", "Periwinkle", "Raspberry",
  ]),
  product("oxford-shirt", "Sample Oxford Shirt", "tops", [
    "Optic White", "Sky", "Cornflower", "Mint", "Pine", "Sand", "Charcoal", "Seafoam",
  ]),
  product("breton-top", "Sample Striped Breton Top", "tops", [
    ["Navy / White stripe", { colours: [{ hex: fixtureColours.Navy, coverage: 0.55 }, { hex: fixtureColours["Optic White"], coverage: 0.45 }], source: "curated", reviewedAt }],
    ["Rust / Ivory stripe", { colours: [{ hex: fixtureColours.Rust, coverage: 0.55 }, { hex: fixtureColours.Ivory, coverage: 0.45 }], source: "curated", reviewedAt }],
    ["Black / Ivory stripe", { colours: [{ hex: fixtureColours.Black, coverage: 0.5 }, { hex: fixtureColours.Ivory, coverage: 0.5 }], source: "curated", reviewedAt }],
  ]),

  // Knitwear
  product("rust-stitch-cardigan", "Sample Rust-Stitch Cardigan", "knitwear", [
    // The title mentions rust, but only one colourway is rust.
    "Black", "Charcoal", "Heather Grey", "Rust", "Icy Pink",
  ]),
  product("merino-crew", "Sample Merino Crew Sweater", "knitwear", [
    "Oatmeal", "Camel", "Chocolate", "Olive", "Mustard", "Forest", "Burgundy", "Navy", "Cool Grey", "Royal Blue", "True Red", "Lilac", "Moss", "Warm Grey",
  ]),
  product("cotton-cardigan", "Sample Cotton Cardigan", "knitwear", [
    "Soft White", "Powder Pink", "Mint", "Butter", "Sky", "Taupe", "Plum", "Turquoise", "Pumpkin", "Cocoa",
  ]),

  // Dresses
  product("wrap-dress", "Sample Wrap Dress", "dresses", [
    "Emerald", "Royal Blue", "Fuchsia", "True Red", "Black", "Terracotta", "Teal", "Mauve", "Coral", "Aubergine",
  ]),
  product("shirt-dress", "Sample Linen Shirt Dress", "dresses", [
    "Ivory", "Sage", "Sky", "Stone", "Olive", "Brick", "Periwinkle", "Peach", "Navy",
  ]),
  product("floral-midi", "Sample Floral Midi Dress", "dresses", [
    // A busy print with no dominant colour: needs a person to judge.
    ["Mixed floral", { colours: [{ hex: fixtureColours.Coral, coverage: 0.3 }, { hex: fixtureColours.Sage, coverage: 0.3 }, { hex: fixtureColours.Ivory, coverage: 0.25 }, { hex: fixtureColours.Navy, coverage: 0.15 }], source: "curated", reviewedAt }],
    // Only a colour name is known: never matched.
    ["Seasonal Sage", { colours: [], source: "name-only", reviewedAt }],
    "Dusty Rose",
    "Forest",
  ]),

  // Outerwear
  product("wool-coat", "Sample Wool Overcoat", "outerwear", [
    "Camel", "Charcoal", "Black", "Navy", "Chocolate", "Burgundy", "Oatmeal", "Cool Grey", "Warm Grey", "Cocoa",
  ]),
  product("trench", "Sample Trench Coat", "outerwear", [
    "Stone", "Sand", "Taupe", "Navy", "Olive", "Black", "Slate Blue",
  ]),
  product("puffer", "Sample Quilted Jacket", "outerwear", [
    "Black", "Pine", "Cobalt", "Tangerine", "Lilac", "Moss", "Pumpkin", "Seafoam",
  ]),

  // Bottoms
  product("wide-trouser", "Sample Wide-Leg Trousers", "bottoms", [
    "Black", "Charcoal", "Navy", "Camel", "Ivory", "Olive", "Chocolate", "Taupe", "Burgundy", "Warm Grey", "Cool Grey",
  ]),
  product("straight-jeans", "Sample Straight Jeans", "bottoms", [
    "Denim", "Black", "Optic White", "Soft White", "Ivory",
  ]),
  product("pleated-skirt", "Sample Pleated Midi Skirt", "bottoms", [
    "Sage", "Dusty Rose", "Mustard", "Teal", "Emerald", "Cobalt", "Plum", "Butter", "Terracotta", "Lavender",
  ]),

  // Accessories
  product("silk-scarf", "Sample Silk Square Scarf", "accessories", [
    "Coral", "Turquoise", "Watermelon", "Golden Yellow", "Kelly Green", "Raspberry", "Periwinkle", "Mauve", "Rust", "Teal",
    // A small contrast trim (8%) is ignored when judging the scarf.
    ["Ivory with black edge", { colours: [{ hex: fixtureColours.Ivory, coverage: 0.92 }, { hex: fixtureColours.Black, coverage: 0.08 }], source: "curated", reviewedAt }],
  ]),
  product("tote", "Sample Leather Tote", "accessories", [
    "Camel", "Chocolate", "Black", "Burgundy", "Taupe", "Cocoa", "Navy", "Sand",
  ]),
];

/** Products that exist to exercise matching edge cases. */
export const edgeCaseProductIds = {
  titleMentionsColour: "fx-rust-stitch-cardigan",
  stripes: "fx-breton-top",
  printAndNameOnly: "fx-floral-midi",
  ignoredTrim: "fx-silk-scarf",
} as const;
