import { describe, expect, it } from "vitest";
import { seasonSlugs } from "@/lib/seasons";
import { getSeasonProduct, listSeasonCards } from "@/lib/shop/catalogue";
import { shopCategorySlugs } from "@/lib/shop/categories";
import { matchVariant } from "@/lib/shop/colour-match";
import { type CurationDecision, createLedger, isApprovedFor, reviewState } from "@/lib/shop/curation";
import { fixtureCurationDecisions, getCurationLedger } from "@/lib/shop/fixture-curation";
import { edgeCaseProductIds, fixtureProducts } from "@/lib/shop/fixtures";
import { offerProblem } from "@/lib/shop/offers";
import { shopProductPath, shopSeasonPath } from "@/lib/shop/paths";
import { type ShopProvider, createFixtureProvider, offerEdgeCases, syntheticOffer } from "@/lib/shop/provider";

const provider = createFixtureProvider();
const ledger = getCurationLedger();
const allVariants = fixtureProducts.flatMap((p) => p.variants);

describe("shop catalogue (human-curated)", () => {
  it("every card shows a colourway a person approved for that season, with a publishable offer for exactly it", async () => {
    for (const season of seasonSlugs) {
      for (const category of shopCategorySlugs) {
        for (const card of await listSeasonCards(provider, ledger, season, category)) {
          expect(card.product.category).toBe(category);
          expect(card.product.variants).toContain(card.variant);
          expect(isApprovedFor(ledger, card.variant, season), `${season} ${card.variant.id}`).toBe(true);
          expect(offerProblem(card.offer, card.variant)).toBeNull();
        }
      }
    }
  });

  it("has approved products for every season", async () => {
    for (const season of seasonSlugs) {
      expect((await listSeasonCards(provider, ledger, season)).length, season).toBeGreaterThanOrEqual(5);
    }
  });

  it("never shows an unreviewed colourway, even when the engine recommends it", async () => {
    const unreviewed = allVariants.filter((v) => reviewState(ledger, v) === "unreviewed");
    const engineFavoured = unreviewed.flatMap((variant) =>
      seasonSlugs.filter((season) => matchVariant(season, variant).status === "recommended").map((season) => ({ variant, season })),
    );
    expect(engineFavoured.length).toBeGreaterThan(0);
    for (const { variant, season } of engineFavoured) {
      const cards = await listSeasonCards(provider, ledger, season);
      expect(cards.map((c) => c.variant.id)).not.toContain(variant.id);
      const detail = await getSeasonProduct(provider, ledger, season, variant.productId);
      expect(detail?.approved.map((v) => v.variant.id) ?? []).not.toContain(variant.id);
    }
  });

  it("shows a human approval even where the engine disagrees: the engine never decides", async () => {
    const overruled = fixtureCurationDecisions.flatMap((d) =>
      d.status === "approved"
        ? d.seasons
            .filter((season) => matchVariant(season, allVariants.find((v) => v.id === d.variantId)!).status !== "recommended")
            .map((season) => ({ id: d.variantId, season }))
        : [],
    );
    expect(overruled.length).toBeGreaterThan(0);
    const shown = await Promise.all(
      overruled.map(async ({ id, season }) => {
        const variant = allVariants.find((v) => v.id === id)!;
        const detail = await getSeasonProduct(provider, ledger, season, variant.productId);
        return detail?.approved.some((v) => v.variant.id === id) ?? false;
      }),
    );
    expect(shown.filter(Boolean).length).toBeGreaterThan(0);
  });

  it("never shows rejected colourways", async () => {
    const rejected = fixtureCurationDecisions.filter((d) => d.status === "rejected");
    expect(rejected.length).toBeGreaterThan(0);
    for (const season of seasonSlugs) {
      const ids = (await listSeasonCards(provider, ledger, season)).map((c) => c.variant.id);
      for (const decision of rejected) expect(ids).not.toContain(decision.variantId);
    }
  });

  it("hides an approval whose colour evidence changed after review", async () => {
    const decision = fixtureCurationDecisions.find((d) => d.variantId === "fx-wool-coat--camel")!;
    const stale: CurationDecision = { ...decision, evidence: "curated:#000000@1" };
    const staleLedger = createLedger([...fixtureCurationDecisions.filter((d) => d !== decision), stale]);
    const variant = allVariants.find((v) => v.id === decision.variantId)!;
    expect(reviewState(staleLedger, variant)).toBe("needs-re-review");
    const detail = await getSeasonProduct(provider, staleLedger, "warm-autumn", "fx-wool-coat");
    expect(detail?.approved.map((v) => v.variant.id) ?? []).not.toContain(variant.id);
  });

  it("shows nothing at all with an empty ledger", async () => {
    const empty = createLedger([]);
    for (const season of seasonSlugs) expect(await listSeasonCards(provider, empty, season)).toEqual([]);
    expect(await getSeasonProduct(provider, empty, "warm-autumn", "fx-wool-coat")).toBeNull();
  });

  it("never recommends a colourway because the product title names a colour", async () => {
    const product = fixtureProducts.find((p) => p.id === edgeCaseProductIds.titleMentionsColour)!;
    expect(product.title).toMatch(/Rust/);
    const card = (await listSeasonCards(provider, ledger, "cool-winter", "knitwear")).find((c) => c.product.id === product.id);
    expect(card?.variant.merchantColourName).toBeDefined();
    expect(card?.variant.merchantColourName).not.toBe("Rust");
    const detail = await getSeasonProduct(provider, ledger, "cool-winter", product.id);
    expect(detail!.approved.map((v) => v.variant.merchantColourName)).not.toContain("Rust");
  });

  it("hides approved colourways whose offer is second-hand, from an unapproved merchant, out of stock or unverified", async () => {
    const blocked = [
      ...Object.keys(offerEdgeCases),
      ...fixtureCurationDecisions.filter((d) => d.status === "approved" && syntheticOffer({ id: d.variantId, options: {} }).availability === "out-of-stock").map((d) => d.variantId),
    ];
    expect(blocked.length).toBeGreaterThan(3);
    for (const id of Object.keys(offerEdgeCases)) expect(reviewState(ledger, allVariants.find((v) => v.id === id)!)).toBe("approved");
    for (const season of seasonSlugs) {
      const ids = (await listSeasonCards(provider, ledger, season)).map((c) => c.variant.id);
      for (const id of blocked) expect(ids, `${season} ${id}`).not.toContain(id);
    }
  });

  it("explains why an offer is not publishable", () => {
    const variant = allVariants.find((v) => v.id === "fx-wool-coat--camel")!;
    const offer = syntheticOffer(variant);
    expect(offerProblem(offer, variant)).toBeNull();
    expect(offerProblem({ ...offer, condition: "used" }, variant)).toBe("not-new");
    expect(offerProblem({ ...offer, condition: "unknown" }, variant)).toBe("not-new");
    expect(offerProblem({ ...offer, availability: "unknown" }, variant)).toBe("not-in-stock");
    expect(offerProblem({ ...offer, merchantId: "someone-else" }, variant)).toBe("merchant-not-approved");
    expect(offerProblem({ ...offer, selectedOptions: { Color: "Black" } }, variant)).toBe("substituted");
    expect(offerProblem({ ...offer, variantId: "fx-wool-coat--black" }, variant)).toBe("substituted");
  });

  it("never shows an offer the provider substituted for another colour", async () => {
    // A provider that relaxes the colour selection for every colourway (as
    // Channel3 does for an unknown option): it returns the first colourway's offer.
    const substituting: ShopProvider = {
      ...provider,
      async getOffers(productId, variantIds) {
        const offers = await provider.getOffers(productId, variantIds);
        const product = (await provider.getProduct(productId))!;
        return offers.map((offer) => ({ ...offer, selectedOptions: { ...product.variants[0].options } }));
      },
    };
    for (const card of await listSeasonCards(substituting, ledger, "deep-autumn")) {
      expect(card.variant.id).toBe(card.product.variants[0].id);
      expect(card.offer.selectedOptions).toEqual(card.variant.options);
    }
  });

  it("orders cards deterministically", async () => {
    const first = await listSeasonCards(provider, ledger, "deep-autumn");
    const second = await listSeasonCards(provider, ledger, "deep-autumn");
    expect(first.map((c) => c.product.id)).toEqual(second.map((c) => c.product.id));
    expect(first.map((c) => c.product.title)).toEqual([...first.map((c) => c.product.title)].sort((x, y) => x.localeCompare(y)));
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
    await listSeasonCards(spy, ledger, "soft-autumn");
    await getSeasonProduct(spy, ledger, "soft-autumn", "fx-wool-coat");
    expect(JSON.stringify(calls)).not.toMatch(/autumn|spring|summer|winter/);
  });

  it("supports preview-only empty and error states", async () => {
    expect(await listSeasonCards(createFixtureProvider("empty"), ledger, "warm-autumn")).toEqual([]);
    await expect(listSeasonCards(createFixtureProvider("error"), ledger, "warm-autumn")).rejects.toThrow(/Simulated/);
  });

  it("returns null for an unknown product", async () => {
    expect(await getSeasonProduct(provider, ledger, "warm-autumn", "fx-nope")).toBeNull();
  });

  it("builds URLs from season, category and ids only", () => {
    expect(shopSeasonPath("warm-autumn")).toBe("/shop/warm-autumn");
    expect(shopSeasonPath("warm-autumn", "knitwear")).toBe("/shop/warm-autumn?category=knitwear");
    expect(shopProductPath("warm-autumn", "fx-tote", "fx-tote--camel")).toBe(
      "/shop/warm-autumn/product/fx-tote?colour=fx-tote--camel",
    );
  });
});
