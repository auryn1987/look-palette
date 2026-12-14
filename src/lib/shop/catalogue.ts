/**
 * Joins our curated catalogue, human curation decisions and current provider
 * data for the shop pages.
 *
 * Which colourways can appear comes from our catalogue store (curated ids).
 * A colourway is shown for a season only if it is active in the catalogue, a
 * person approved it for that season (`curation.ts`) and it has a publishable
 * offer (`offers.ts`). The matching engine plays no part here: its
 * suggestions are for reviewers only. Titles, images, colours and offers
 * come from the provider at request time and are never stored.
 */

import type { SeasonSlug } from "@/lib/seasons";
import { type CurationLedger, approvedSeasons, isApprovedFor } from "./curation";
import { publishableOffer } from "./offers";
import type { ShopProvider } from "./provider";
import type { CatalogueStore, CuratedColourway, CurationStore } from "./store/types";
import type { Offer, Product, ProductVariant, ShopCategorySlug } from "./types";

/** Where shop data comes from: the provider for product data, our stores for what to show. */
export interface ShopSources {
  provider: ShopProvider;
  catalogue: CatalogueStore;
  curation: CurationStore;
}

export interface ShopCard {
  product: Product;
  variant: ProductVariant;
  offer: Offer;
  /** Other colourways of the same product approved for this season and available. */
  otherApprovedCount: number;
}

export interface VariantView {
  variant: ProductVariant;
  /** Every season a person approved this colourway for. */
  seasons: SeasonSlug[];
  offer: Offer | null;
}

/** Curated colourways grouped by product, in a stable order. */
function byProduct(colourways: CuratedColourway[]) {
  const groups = new Map<string, Set<string>>();
  for (const c of colourways) groups.set(c.productId, (groups.get(c.productId) ?? new Set()).add(c.variantId));
  return groups;
}

async function approvedViews(
  sources: ShopSources,
  ledger: CurationLedger,
  season: SeasonSlug,
  product: Product,
  curated: Set<string>,
): Promise<VariantView[]> {
  const approved = product.variants.filter((variant) => curated.has(variant.id) && isApprovedFor(ledger, variant, season));
  if (approved.length === 0) return [];
  // Offers are fetched only for approved colourways: nothing else is shown.
  const offers = await sources.provider.getOffers(product.id, approved.map((variant) => variant.id));
  return approved.map((variant) => ({ variant, seasons: approvedSeasons(ledger, variant), offer: publishableOffer(offers, variant) }));
}

/** Cards for a season, ordered by title then id. `category` omitted means every category. */
export async function listSeasonCards(sources: ShopSources, season: SeasonSlug, category?: ShopCategorySlug): Promise<ShopCard[]> {
  const [colourways, ledger] = await Promise.all([sources.catalogue.listColourways({ category }), sources.curation.ledger()]);
  const cards = await Promise.all(
    [...byProduct(colourways)].map(async ([productId, curated]): Promise<ShopCard | null> => {
      const product = await sources.provider.getProduct(productId);
      if (!product) return null;
      const available = (await approvedViews(sources, ledger, season, product, curated)).filter((view) => view.offer);
      if (available.length === 0) return null;
      const [{ variant, offer }] = available;
      return { product, variant, offer: offer!, otherApprovedCount: available.length - 1 };
    }),
  );
  return cards
    .filter((card): card is ShopCard => card !== null)
    .sort((x, y) => x.product.title.localeCompare(y.product.title) || x.product.id.localeCompare(y.product.id));
}

export interface SeasonProduct {
  product: Product;
  /** Colourways approved for this season with a publishable offer. Never empty. */
  approved: (VariantView & { offer: Offer })[];
}

/** A product as shown for one season, or null if none of its curated colourways is approved and available for it. */
export async function getSeasonProduct(sources: ShopSources, season: SeasonSlug, productId: string): Promise<SeasonProduct | null> {
  const [colourways, ledger] = await Promise.all([sources.catalogue.listColourways(), sources.curation.ledger()]);
  const curated = byProduct(colourways).get(productId);
  if (!curated) return null;
  const product = await sources.provider.getProduct(productId);
  if (!product) return null;
  const approved = (await approvedViews(sources, ledger, season, product, curated)).filter(
    (view): view is VariantView & { offer: Offer } => view.offer !== null,
  );
  return approved.length > 0 ? { product, approved } : null;
}
