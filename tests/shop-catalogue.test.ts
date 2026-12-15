import { describe, expect, it } from "vitest";
import { seasonSlugs } from "@/lib/seasons";
import { getSeasonProduct, listSeasonCards, listSeasonPage } from "@/lib/shop/catalogue";
import { shopCategorySlugs } from "@/lib/shop/categories";
import { matchVariant } from "@/lib/shop/colour-match";
import { type CurationDecision, isApprovedFor, reviewState } from "@/lib/shop/curation";
import { fixtureSnapshot, getFixtureStores } from "@/lib/shop/fixture-store";
import { edgeCaseProductIds, fixtureProducts } from "@/lib/shop/fixtures";
import { offerProblem } from "@/lib/shop/offers";
import { parseShopPage, shopProductPath, shopSeasonPath } from "@/lib/shop/paths";
import { type ShopProvider, createFixtureProvider, offerEdgeCases, syntheticOffer } from "@/lib/shop/provider";
import { type StoreSnapshot, createMemoryStores } from "@/lib/shop/store/memory";

const provider = createFixtureProvider();
const sources = { provider, ...getFixtureStores() };
const ledger = await sources.curation.ledger();
const fixtureCurationDecisions = fixtureSnapshot.decisions;
/** Sources whose stores hold a modified copy of the fixture snapshot. */
const withSnapshot = (change: (snapshot: StoreSnapshot) => StoreSnapshot) => ({
  provider,
  ...createMemoryStores(change(structuredClone(fixtureSnapshot))),
});
const allVariants = fixtureProducts.flatMap((p) => p.variants);

describe("shop catalogue (human-curated)", () => {
  it("every card shows a colourway a person approved for that season, with a publishable offer for exactly it", async () => {
    for (const season of seasonSlugs) {
      for (const category of shopCategorySlugs) {
        for (const card of await listSeasonCards(sources, season, category)) {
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
      expect((await listSeasonCards(sources, season)).length, season).toBeGreaterThanOrEqual(5);
    }
  });

  it("never shows an unreviewed colourway, even when the engine recommends it", async () => {
    const unreviewed = allVariants.filter((v) => reviewState(ledger, v) === "unreviewed");
    const engineFavoured = unreviewed.flatMap((variant) =>
      seasonSlugs.filter((season) => matchVariant(season, variant).status === "recommended").map((season) => ({ variant, season })),
    );
    expect(engineFavoured.length).toBeGreaterThan(0);
    for (const { variant, season } of engineFavoured) {
      const cards = await listSeasonCards(sources, season);
      expect(cards.map((c) => c.variant.id)).not.toContain(variant.id);
      const detail = await getSeasonProduct(sources, season, variant.productId);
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
        const detail = await getSeasonProduct(sources, season, variant.productId);
        return detail?.approved.some((v) => v.variant.id === id) ?? false;
      }),
    );
    expect(shown.filter(Boolean).length).toBeGreaterThan(0);
  });

  it("never shows rejected colourways", async () => {
    const rejected = fixtureCurationDecisions.filter((d) => d.status === "rejected");
    expect(rejected.length).toBeGreaterThan(0);
    for (const season of seasonSlugs) {
      const ids = (await listSeasonCards(sources, season)).map((c) => c.variant.id);
      for (const decision of rejected) expect(ids).not.toContain(decision.variantId);
    }
  });

  it("hides an approval whose colour evidence changed after review", async () => {
    const decision = fixtureCurationDecisions.find((d) => d.variantId === "fx-wool-coat--camel")!;
    const stale: CurationDecision = { ...decision, evidence: "v1:0000000000000000" };
    const staleSources = withSnapshot((s) => ({ ...s, decisions: s.decisions.map((d) => (d.variantId === stale.variantId ? stale : d)) }));
    const variant = allVariants.find((v) => v.id === decision.variantId)!;
    expect(reviewState(await staleSources.curation.ledger(), variant)).toBe("needs-re-review");
    const detail = await getSeasonProduct(staleSources, "warm-autumn", "fx-wool-coat");
    expect(detail?.approved.map((v) => v.variant.id) ?? []).not.toContain(variant.id);
  });

  it("shows nothing at all without curation decisions", async () => {
    const empty = withSnapshot((s) => ({ ...s, decisions: [] }));
    for (const season of seasonSlugs) expect(await listSeasonCards(empty, season)).toEqual([]);
    expect(await getSeasonProduct(empty, "warm-autumn", "fx-wool-coat")).toBeNull();
  });

  it("shows only colourways in our catalogue: retired or uncatalogued colourways never appear", async () => {
    const id = "fx-wool-coat--camel";
    expect((await getSeasonProduct(sources, "warm-autumn", "fx-wool-coat"))?.approved.map((v) => v.variant.id)).toContain(id);
    const retired = withSnapshot((s) => ({ ...s, colourways: s.colourways.map((c) => (c.variantId === id ? { ...c, status: "retired" } : c)) }));
    const uncatalogued = withSnapshot((s) => ({
      ...s,
      colourways: s.colourways.filter((c) => c.variantId !== id),
      decisions: s.decisions.filter((d) => d.variantId !== id),
    }));
    for (const changed of [retired, uncatalogued]) {
      const cards = await listSeasonCards(changed, "warm-autumn");
      expect(cards.map((c) => c.variant.id)).not.toContain(id);
      expect((await getSeasonProduct(changed, "warm-autumn", "fx-wool-coat"))?.approved.map((v) => v.variant.id) ?? []).not.toContain(id);
    }
  });

  it("catalogue categories agree with the products", () => {
    for (const c of fixtureSnapshot.colourways) {
      expect(fixtureProducts.find((p) => p.id === c.productId)?.category, c.variantId).toBe(c.category);
    }
  });

  it("never recommends a colourway because the product title names a colour", async () => {
    const product = fixtureProducts.find((p) => p.id === edgeCaseProductIds.titleMentionsColour)!;
    expect(product.title).toMatch(/Rust/);
    const card = (await listSeasonCards(sources, "cool-winter", "knitwear")).find((c) => c.product.id === product.id);
    expect(card?.variant.merchantColourName).toBeDefined();
    expect(card?.variant.merchantColourName).not.toBe("Rust");
    const detail = await getSeasonProduct(sources, "cool-winter", product.id);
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
      const ids = (await listSeasonCards(sources, season)).map((c) => c.variant.id);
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
    expect(offerProblem({ ...offer, price: null }, variant)).toBe("no-price");
    expect(offerProblem({ ...offer, price: { amountMinor: 0, currency: "USD" } }, variant)).toBe("no-price");
    expect(offerProblem({ ...offer, price: { amountMinor: 10.5, currency: "USD" } }, variant)).toBe("no-price");
    expect(offerProblem({ ...offer, price: { amountMinor: 1000, currency: "AUD" as "USD" } }, variant)).toBe("no-price");
    // Synthetic offers never link anywhere.
    expect(offerProblem({ ...offer, destination: "https://example.com/buy" }, variant)).toBe("synthetic-link");
  });

  it("shows live offers only when fetched for this request, with an HTTPS destination", () => {
    const variant = allVariants.find((v) => v.id === "fx-wool-coat--camel")!;
    const now = Date.parse("2026-12-14T12:00:00.000Z");
    const live = { ...syntheticOffer(variant), synthetic: false, destination: "https://www.buy.trychannel3.com/x", fetchedAt: "2026-12-14T11:59:30.000Z" };
    expect(offerProblem(live, variant, undefined, now)).toBeNull();
    expect(offerProblem({ ...live, fetchedAt: "2026-12-14T11:58:59.000Z" }, variant, undefined, now)).toBe("stale");
    expect(offerProblem({ ...live, fetchedAt: "2026-12-14T12:05:00.000Z" }, variant, undefined, now)).toBe("stale");
    expect(offerProblem({ ...live, fetchedAt: "not a date" }, variant, undefined, now)).toBe("stale");
    expect(offerProblem({ ...live, destination: null }, variant, undefined, now)).toBe("no-destination");
    expect(offerProblem({ ...live, destination: "http://www.buy.trychannel3.com/x" }, variant, undefined, now)).toBe("no-destination");
    expect(offerProblem({ ...live, destination: "javascript:alert(1)" }, variant, undefined, now)).toBe("no-destination");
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
    for (const card of await listSeasonCards({ ...sources, provider: substituting }, "deep-autumn")) {
      expect(card.variant.id).toBe(card.product.variants[0].id);
      expect(card.offer.selectedOptions).toEqual(card.variant.options);
    }
  });

  it("orders cards deterministically", async () => {
    const first = await listSeasonCards(sources, "deep-autumn");
    const second = await listSeasonCards(sources, "deep-autumn");
    expect(first.map((c) => c.product.id)).toEqual(second.map((c) => c.product.id));
    expect(first.map((c) => c.product.title)).toEqual([...first.map((c) => c.product.title)].sort((x, y) => x.localeCompare(y)));
  });

  it("only asks the provider for product and colourway ids, never the season", async () => {
    const calls: unknown[][] = [];
    const spy: ShopProvider = {
      id: "fixtures",
      synthetic: true,
      getProduct: async (...args) => (calls.push(args), provider.getProduct(...args)),
      getOffers: async (...args) => (calls.push(args), provider.getOffers(...args)),
    };
    await listSeasonCards({ ...sources, provider: spy }, "soft-autumn");
    await getSeasonProduct({ ...sources, provider: spy }, "soft-autumn", "fx-wool-coat");
    expect(JSON.stringify(calls)).not.toMatch(/autumn|spring|summer|winter/);
  });

  it("supports preview-only empty and error states", async () => {
    expect(await listSeasonCards({ ...sources, provider: createFixtureProvider("empty") }, "warm-autumn")).toEqual([]);
    await expect(listSeasonCards({ ...sources, provider: createFixtureProvider("error") }, "warm-autumn")).rejects.toThrow(/Simulated/);
  });

  it("returns null for an unknown product", async () => {
    expect(await getSeasonProduct(sources, "warm-autumn", "fx-nope")).toBeNull();
  });

  it("builds URLs from season, category and ids only", () => {
    expect(shopSeasonPath("warm-autumn")).toBe("/shop/warm-autumn");
    expect(shopSeasonPath("warm-autumn", "knitwear")).toBe("/shop/warm-autumn?category=knitwear");
    expect(shopProductPath("warm-autumn", "fx-tote", "fx-tote--camel")).toBe(
      "/shop/warm-autumn/product/fx-tote?colour=fx-tote--camel",
    );
    expect(shopSeasonPath("warm-autumn", undefined, 1)).toBe("/shop/warm-autumn");
    expect(shopSeasonPath("warm-autumn", undefined, 2)).toBe("/shop/warm-autumn?page=2");
    expect(shopSeasonPath("warm-autumn", "knitwear", 3)).toBe("/shop/warm-autumn?category=knitwear&page=3");
  });

  it("accepts only plain page numbers from 1 to 999", () => {
    expect(parseShopPage(undefined)).toBe(1);
    expect(parseShopPage("2")).toBe(2);
    expect(parseShopPage("999")).toBe(999);
    for (const bad of ["0", "01", "1000", "-1", "1.5", "two", "", " 2", ["1", "2"]]) expect(parseShopPage(bad)).toBeNull();
  });
});

describe("provider requests from season pages", () => {
  function spying() {
    const calls: { productId: string; variantIds: string[] }[] = [];
    const spy: ShopProvider = {
      ...provider,
      getProduct: (productId, variantIds) => {
        calls.push({ productId, variantIds: variantIds ?? [] });
        return provider.getProduct(productId, variantIds);
      },
    };
    return { calls, sources: { ...sources, provider: spy } };
  }

  it("asks only for colourways a person approved for that season", async () => {
    for (const season of seasonSlugs) {
      const { calls, sources: s } = spying();
      await listSeasonPage(s, season);
      expect(calls.length, season).toBeGreaterThan(0);
      for (const { productId, variantIds } of calls) {
        expect(variantIds.length).toBeGreaterThan(0);
        for (const id of variantIds) {
          const decision = ledger.get(id);
          expect(decision?.status, id).toBe("approved");
          expect(decision?.seasons, id).toContain(season);
          expect(decision?.productId).toBe(productId);
        }
      }
    }
  });

  it("fetches at most one page of products, and pages cover every card once", async () => {
    const full = (await listSeasonPage(sources, "warm-autumn", { pageSize: 48 })).cards.map((c) => c.product.id);
    const { calls, sources: s } = spying();
    const first = await listSeasonPage(s, "warm-autumn", { pageSize: 5 });
    expect(calls).toHaveLength(5);
    expect(first.pageCount).toBeGreaterThanOrEqual(Math.ceil(full.length / 5));
    const paged: string[] = [];
    for (let page = 1; page <= first.pageCount; page += 1) {
      paged.push(...(await listSeasonPage(sources, "warm-autumn", { pageSize: 5, page })).cards.map((c) => c.product.id));
    }
    expect(paged.sort()).toEqual([...full].sort());
    expect((await listSeasonPage(sources, "warm-autumn", { pageSize: 5, page: 999 })).page).toBe(first.pageCount);
    expect((await listSeasonPage(sources, "warm-autumn", { pageSize: 1000 })).cards.length).toBeLessThanOrEqual(48);
  });

  it("shows the same first page as before for every season (no season exceeds one page)", async () => {
    for (const season of seasonSlugs) {
      const page = await listSeasonPage(sources, season);
      expect(page.pageCount, season).toBe(1);
      expect(await listSeasonCards(sources, season)).toEqual(page.cards);
    }
  });
});
