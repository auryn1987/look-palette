/**
 * Where shop products come from.
 *
 * The interface is shaped for Channel3 (product ids, per-variant option
 * selection, offers refreshed at display time) but only the synthetic
 * fixture provider exists. There is no Channel3 client, API key or network
 * request in this codebase yet; see docs/SHOP-ARCHITECTURE.md.
 *
 * Providers receive only product and colourway ids. They never receive the
 * visitor's season, assessment answers or anything else about the visitor:
 * seasonal matching happens on our side, after the products arrive.
 */

import { fixtureProducts } from "./fixtures";
import type { Offer, Product, ProductVariant, ProviderId } from "./types";

export interface ShopProvider {
  readonly id: ProviderId;
  /** True when records are development fixtures that must be labelled as such. */
  readonly synthetic: boolean;
  /**
   * A product by id. Which products are shown comes from our catalogue store
   * (curated colourway ids), never from provider search at page load.
   * `variantIds` are the colourways the page needs (already approved for the
   * season); a live provider fetches only those and may omit the rest.
   */
  getProduct(productId: string, variantIds?: string[]): Promise<Product | null>;
  /**
   * Current offers for the given variants of one product. Live: fetched at
   * display time (Channel3 product detail is free and its offers, prices and
   * buy links must be refreshed before they are shown).
   */
  getOffers(productId: string, variantIds: string[]): Promise<Offer[]>;
}

/** Preview-only states for reviewing the empty and error UI. */
export type FixtureScenario = "normal" | "empty" | "error";

export function isFixtureScenario(value: unknown): value is FixtureScenario {
  return value === "normal" || value === "empty" || value === "error";
}

/** Small, stable hash so synthetic offers are the same on every render. */
function hash(text: string) {
  let value = 2166136261;
  for (const char of text) value = Math.imul(value ^ char.charCodeAt(0), 16777619);
  return value >>> 0;
}

/**
 * Synthetic offers that must never be shown, to exercise the offer policy:
 * a second-hand listing, a merchant that isn't approved and unverified stock.
 */
export const offerEdgeCases: Record<string, Partial<Offer>> = {
  "fx-tote--chocolate": { condition: "used", merchant: "Sample Resale Marketplace", merchantId: "sample-resale-marketplace" },
  "fx-silk-scarf--turquoise": { merchant: "Sample Unapproved Store", merchantId: "sample-unapproved-store" },
  "fx-wrap-dress--emerald": { availability: "unknown" },
};

/**
 * A synthetic offer. Prices and stock are generated from the variant id so
 * that layouts can be reviewed; they are never real and the UI says so.
 * `destination` is always null: the preview never links to a retailer.
 */
export function syntheticOffer(variant: Pick<ProductVariant, "id" | "options">): Offer {
  const variantId = variant.id;
  const h = hash(variantId);
  const letter = "ABC"[h % 3];
  return {
    variantId,
    merchant: `Sample Retailer ${letter}`,
    merchantId: `sample-retailer-${letter.toLowerCase()}`,
    condition: "new",
    price: { amountMinor: (29 + (h % 17) * 10) * 100, currency: "USD" },
    // Roughly one variant in seven is out of stock, to exercise fallbacks.
    availability: h % 7 === 0 ? "out-of-stock" : "in-stock",
    selectedOptions: { ...variant.options },
    destination: null,
    fetchedAt: "2026-12-05T00:00:00.000Z",
    synthetic: true,
    ...offerEdgeCases[variantId],
  };
}

export function createFixtureProvider(scenario: FixtureScenario = "normal"): ShopProvider {
  const fail = () => {
    if (scenario === "error") throw new Error("Simulated provider failure (preview scenario)");
  };

  return {
    id: "fixtures",
    synthetic: true,
    async getProduct(productId) {
      fail();
      if (scenario === "empty") return null;
      return fixtureProducts.find((product) => product.id === productId) ?? null;
    },
    async getOffers(productId, variantIds) {
      fail();
      const product = fixtureProducts.find((p) => p.id === productId);
      return (product?.variants ?? []).filter((v) => variantIds.includes(v.id)).map(syntheticOffer);
    },
  };
}

/**
 * The provider the shop pages use. Only fixtures exist. A live provider will
 * be added behind its own approval, as a server-only module.
 */
export function getShopProvider(options: { scenario?: FixtureScenario } = {}): ShopProvider {
  return createFixtureProvider(options.scenario);
}
