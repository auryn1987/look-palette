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
import { approvedMerchantIds, publishableOffer } from "./offers";
import type { ShopProvider } from "./provider";
import type { CatalogueStore, CuratedColourway, CurationStore } from "./store/types";
import type { Offer, Product, ProductVariant, ShopCategorySlug } from "./types";

/** Where shop data comes from: the provider for product data, our stores for what to show. */
export interface ShopSources {
  provider: ShopProvider;
  catalogue: CatalogueStore;
  curation: CurationStore;
  /** Merchants whose offers may be shown (`offers.ts`); defaults to `approvedMerchantIds`. */
  approvedMerchants?: readonly string[];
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

/** Most products one season page fetches from the provider. */
export const SEASON_PAGE_SIZE = 24;
const MAX_PAGE_SIZE = 48;

/**
 * Curated colourways a person approved for this season, grouped by product
 * in a stable order (product id). Decided from our own records only, before
 * the provider is asked for anything; the live check after fetching
 * (`isApprovedFor`) still applies, so a stale approval drops out then.
 */
function eligibleByProduct(colourways: CuratedColourway[], ledger: CurationLedger, season: SeasonSlug) {
  const groups = new Map<string, string[]>();
  for (const c of [...colourways].sort((x, y) => x.productId.localeCompare(y.productId) || x.variantId.localeCompare(y.variantId))) {
    const decision = ledger.get(c.variantId);
    if (decision?.status !== "approved" || decision.productId !== c.productId || !decision.seasons.includes(season)) continue;
    groups.set(c.productId, [...(groups.get(c.productId) ?? []), c.variantId]);
  }
  return groups;
}

async function approvedViews(
  sources: ShopSources,
  ledger: CurationLedger,
  season: SeasonSlug,
  productId: string,
  eligible: string[],
): Promise<{ product: Product; views: VariantView[] } | null> {
  // Only colourways already approved for this season are fetched.
  const product = await sources.provider.getProduct(productId, eligible);
  if (!product) return null;
  const approved = product.variants.filter((variant) => eligible.includes(variant.id) && isApprovedFor(ledger, variant, season));
  if (approved.length === 0) return { product, views: [] };
  // Offers are fetched only for approved colourways: nothing else is shown.
  const offers = await sources.provider.getOffers(product.id, approved.map((variant) => variant.id));
  return { product, views: approved.map((variant) => ({ variant, seasons: approvedSeasons(ledger, variant), offer: publishableOffer(offers, variant, sources.approvedMerchants ?? approvedMerchantIds) })) };
}

export interface SeasonPage {
  cards: ShopCard[];
  /** 1-based. */
  page: number;
  /** Pages of eligible products (at least 1). A page can show fewer cards than its size when offers are missing. */
  pageCount: number;
}

/**
 * One page of cards for a season. Eligibility (active, curated, approved for
 * this season) is decided from our records first; only that page's products
 * are then fetched from the provider. Cards are ordered by title then id
 * within the page. `category` omitted means every category.
 */
export async function listSeasonPage(
  sources: ShopSources,
  season: SeasonSlug,
  options: { category?: ShopCategorySlug; page?: number; pageSize?: number } = {},
): Promise<SeasonPage> {
  const pageSize = Math.min(Math.max(1, Math.floor(options.pageSize ?? SEASON_PAGE_SIZE)), MAX_PAGE_SIZE);
  const [colourways, ledger] = await Promise.all([sources.catalogue.listColourways({ category: options.category }), sources.curation.ledger()]);
  const eligible = [...eligibleByProduct(colourways, ledger, season)];
  const pageCount = Math.max(1, Math.ceil(eligible.length / pageSize));
  const page = Math.min(Math.max(1, Math.floor(options.page ?? 1)), pageCount);
  const cards = await Promise.all(
    eligible.slice((page - 1) * pageSize, page * pageSize).map(async ([productId, variantIds]): Promise<ShopCard | null> => {
      const result = await approvedViews(sources, ledger, season, productId, variantIds);
      const available = result?.views.filter((view) => view.offer) ?? [];
      if (!result || available.length === 0) return null;
      const [{ variant, offer }] = available;
      return { product: result.product, variant, offer: offer!, otherApprovedCount: available.length - 1 };
    }),
  );
  return {
    cards: cards
      .filter((card): card is ShopCard => card !== null)
      .sort((x, y) => x.product.title.localeCompare(y.product.title) || x.product.id.localeCompare(y.product.id)),
    page,
    pageCount,
  };
}

/** The first page of cards for a season. */
export async function listSeasonCards(sources: ShopSources, season: SeasonSlug, category?: ShopCategorySlug): Promise<ShopCard[]> {
  return (await listSeasonPage(sources, season, { category })).cards;
}

export interface SeasonProduct {
  product: Product;
  /** Colourways approved for this season with a publishable offer. Never empty. */
  approved: (VariantView & { offer: Offer })[];
}

/** A product as shown for one season, or null if none of its curated colourways is approved and available for it. */
export async function getSeasonProduct(sources: ShopSources, season: SeasonSlug, productId: string): Promise<SeasonProduct | null> {
  const [colourways, ledger] = await Promise.all([sources.catalogue.listColourways(), sources.curation.ledger()]);
  const eligible = eligibleByProduct(colourways.filter((c) => c.productId === productId), ledger, season).get(productId);
  if (!eligible) return null;
  const result = await approvedViews(sources, ledger, season, productId, eligible);
  const approved = (result?.views ?? []).filter((view): view is VariantView & { offer: Offer } => view.offer !== null);
  return result && approved.length > 0 ? { product: result.product, approved } : null;
}
