import { describe, expect, it } from "vitest";
import { seasonSlugs } from "@/lib/seasons";
import { getSeasonProduct, listSeasonCards } from "@/lib/shop/catalogue";
import { shopCategorySlugs } from "@/lib/shop/categories";
import { matchVariant } from "@/lib/shop/colour-match";
import { edgeCaseProductIds, fixtureProducts } from "@/lib/shop/fixtures";
import { shopProductPath, shopSeasonPath } from "@/lib/shop/paths";
import { type ShopProvider, createFixtureProvider, syntheticOffer } from "@/lib/shop/provider";

const provider = createFixtureProvider();

describe("shop catalogue", () => {
  it("every card shows a variant that itself matches the season and has an in-stock offer for that variant", async () => {
    for (const season of seasonSlugs) {
      for (const category of shopCategorySlugs) {
        for (const card of await listSeasonCards(provider, season, category)) {
          expect(card.product.category).toBe(category);
          expect(card.product.variants).toContain(card.variant);
          expect(matchVariant(season, card.variant).status, `${season} ${card.variant.id}`).toBe("recommended");
          expect(card.offer.variantId).toBe(card.variant.id);
          expect(card.offer.availability).toBe("in-stock");
        }
      }
    }
  });

  it("never recommends a variant because the product title names a colour", async () => {
    const product = fixtureProducts.find((p) => p.id === edgeCaseProductIds.titleMentionsColour)!;
    expect(product.title).toMatch(/Rust/);
    const cards = await listSeasonCards(provider, "cool-winter", "knitwear");
    const card = cards.find((c) => c.product.id === product.id);
    expect(card?.variant.merchantColourName).not.toBe("Rust");
    const detail = await getSeasonProduct(provider, "cool-winter", product.id);
    expect(detail!.suitable.map((v) => v.variant.merchantColourName)).not.toContain("Rust");
    expect(detail!.other.find((v) => v.variant.merchantColourName === "Rust")!.match.status).toBe("not-recommended");
  });

  it("falls back to the next in-palette colour when the closest is out of stock, and hides the product when none is", async () => {
    const outOfStock = fixtureProducts
      .flatMap((p) => p.variants)
      .filter((v) => syntheticOffer(v).availability === "out-of-stock");
    expect(outOfStock.length).toBeGreaterThan(0);
    for (const season of seasonSlugs) {
      for (const card of await listSeasonCards(provider, season)) {
        expect(outOfStock.map((v) => v.id)).not.toContain(card.variant.id);
      }
    }
  });

  it("never shows an offer the provider substituted for another colour", async () => {
    // A provider that relaxes the colour selection for every variant (as
    // Channel3 may): it returns the first colourway's offer instead.
    const substituting: ShopProvider = {
      ...provider,
      async getOffers(productId, variantIds) {
        const offers = await provider.getOffers(productId, variantIds);
        const product = (await provider.getProduct(productId))!;
        return offers.map((offer) => ({ ...offer, selectedOptions: { ...product.variants[0].options } }));
      },
    };
    for (const card of await listSeasonCards(substituting, "deep-autumn")) {
      // Only a variant that really is the first colourway can still be shown.
      expect(card.variant.id).toBe(card.product.variants[0].id);
      expect(card.offer.selectedOptions).toEqual(card.variant.options);
    }
    const detail = await getSeasonProduct(substituting, "warm-autumn", "fx-wool-coat");
    for (const view of [...detail!.suitable, ...detail!.other]) {
      if (view.variant.id !== detail!.product.variants[0].id) expect(view.offer, view.variant.id).toBeNull();
    }
  });

  it("orders cards deterministically: close matches first, then by distance", async () => {
    const first = await listSeasonCards(provider, "deep-autumn");
    const second = await listSeasonCards(provider, "deep-autumn");
    expect(first.map((c) => c.product.id)).toEqual(second.map((c) => c.product.id));
    const tiers = first.map((c) => c.match.tier);
    expect(tiers.indexOf("good") === -1 || tiers.lastIndexOf("close") < tiers.indexOf("good")).toBe(true);
  });

  it("only asks the provider for categories and product ids, never the season", async () => {
    const calls: unknown[][] = [];
    const spy: ShopProvider = {
      id: "fixtures",
      synthetic: true,
      listProducts: async (...args) => (calls.push(args), provider.listProducts(...args)),
      getProduct: async (...args) => (calls.push(args), provider.getProduct(...args)),
      getOffers: async (...args) => (calls.push(args), provider.getOffers(...args)),
    };
    await listSeasonCards(spy, "soft-autumn");
    await getSeasonProduct(spy, "soft-autumn", "fx-wool-coat");
    expect(JSON.stringify(calls)).not.toMatch(/autumn|spring|summer|winter/);
  });

  it("supports preview-only empty and error states", async () => {
    expect(await listSeasonCards(createFixtureProvider("empty"), "warm-autumn")).toEqual([]);
    await expect(listSeasonCards(createFixtureProvider("error"), "warm-autumn")).rejects.toThrow(/Simulated/);
  });

  it("returns null for an unknown product", async () => {
    expect(await getSeasonProduct(provider, "warm-autumn", "fx-nope")).toBeNull();
  });

  it("builds URLs from season, category and ids only", () => {
    expect(shopSeasonPath("warm-autumn")).toBe("/shop/warm-autumn");
    expect(shopSeasonPath("warm-autumn", "knitwear")).toBe("/shop/warm-autumn?category=knitwear");
    expect(shopProductPath("warm-autumn", "fx-tote", "fx-tote--camel")).toBe(
      "/shop/warm-autumn/product/fx-tote?colour=fx-tote--camel",
    );
  });
});
