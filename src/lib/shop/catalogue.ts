/**
 * Joins products, human curation decisions and current offers for the shop
 * pages.
 *
 * A colourway is shown for a season only if a person approved it for that
 * season (`curation.ts`) and it has a publishable offer (`offers.ts`). The
 * matching engine plays no part here: its suggestions are for reviewers only.
 * A card shows one specific approved colourway; the product title and its
 * other colourways never count.
 */

import type { SeasonSlug } from "@/lib/seasons";
import { shopCategorySlugs } from "./categories";
import { type CurationLedger, approvedSeasons, isApprovedFor } from "./curation";
import { publishableOffer } from "./offers";
import type { ShopProvider } from "./provider";
import type { Offer, Product, ProductVariant, ShopCategorySlug } from "./types";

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

async function approvedViews(provider: ShopProvider, ledger: CurationLedger, season: SeasonSlug, product: Product): Promise<VariantView[]> {
  const approved = product.variants.filter((variant) => isApprovedFor(ledger, variant, season));
  if (approved.length === 0) return [];
  // Offers are fetched only for approved colourways: nothing else is shown.
  const offers = await provider.getOffers(product.id, approved.map((variant) => variant.id));
  return approved.map((variant) => ({ variant, seasons: approvedSeasons(ledger, variant), offer: publishableOffer(offers, variant) }));
}

/** Cards for a season, ordered by title then id. `category` omitted means every category. */
export async function listSeasonCards(
  provider: ShopProvider,
  ledger: CurationLedger,
  season: SeasonSlug,
  category?: ShopCategorySlug,
): Promise<ShopCard[]> {
  const categories = category ? [category] : shopCategorySlugs;
  const products = (await Promise.all(categories.map((slug) => provider.listProducts(slug)))).flat();
  const cards = await Promise.all(
    products.map(async (product): Promise<ShopCard | null> => {
      const available = (await approvedViews(provider, ledger, season, product)).filter((view) => view.offer);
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

/** A product as shown for one season, or null if none of its colourways is approved and available for it. */
export async function getSeasonProduct(
  provider: ShopProvider,
  ledger: CurationLedger,
  season: SeasonSlug,
  productId: string,
): Promise<SeasonProduct | null> {
  const product = await provider.getProduct(productId);
  if (!product) return null;
  const approved = (await approvedViews(provider, ledger, season, product)).filter(
    (view): view is VariantView & { offer: Offer } => view.offer !== null,
  );
  return approved.length > 0 ? { product, approved } : null;
}
