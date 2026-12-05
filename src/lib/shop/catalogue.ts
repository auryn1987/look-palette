/**
 * Joins products, seasonal matches and current offers for the shop pages.
 *
 * A card shows one specific variant: the closest-matching colourway that has
 * an in-stock offer. A product appears only if one of its own variants
 * matches; the title and the other variants play no part.
 */

import type { SeasonSlug } from "@/lib/seasons";
import { shopCategorySlugs } from "./categories";
import { matchVariant, suitableVariants } from "./colour-match";
import type { ShopProvider } from "./provider";
import type { Offer, Product, ProductVariant, ShopCategorySlug, VariantMatch } from "./types";

export interface ShopCard {
  product: Product;
  variant: ProductVariant;
  match: VariantMatch;
  offer: Offer;
  /** Other in-palette colourways of the same product that are in stock. */
  otherSuitableCount: number;
}

/**
 * The offer for exactly this variant, or null. An offer whose confirmed
 * selection differs (the provider substituted another colour or size) is
 * treated as no offer, so a card never shows one colour and sells another.
 */
export function offerForVariant(offers: Offer[], variant: ProductVariant): Offer | null {
  const sameOptions = (a: Record<string, string>, b: Record<string, string>) =>
    Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, value]) => b[key] === value);
  return offers.find((offer) => offer.variantId === variant.id && sameOptions(offer.selectedOptions, variant.options)) ?? null;
}

function inStock(offers: Offer[], variant: ProductVariant) {
  const offer = offerForVariant(offers, variant);
  return offer?.availability === "in-stock" ? offer : null;
}

async function cardFor(provider: ShopProvider, season: SeasonSlug, product: Product): Promise<ShopCard | null> {
  const suitable = suitableVariants(season, product.variants);
  if (suitable.length === 0) return null;
  // Offers are fetched only for in-palette variants: nothing else is shown.
  const offers = await provider.getOffers(product.id, suitable.map(({ variant }) => variant.id));
  const available = suitable.filter(({ variant }) => inStock(offers, variant));
  if (available.length === 0) return null;
  const [{ variant, match }] = available;
  return { product, variant, match, offer: inStock(offers, variant)!, otherSuitableCount: available.length - 1 };
}

/** Cards for a season, closest matches first. `category` omitted means every category. */
export async function listSeasonCards(
  provider: ShopProvider,
  season: SeasonSlug,
  category?: ShopCategorySlug,
): Promise<ShopCard[]> {
  const categories = category ? [category] : shopCategorySlugs;
  const products = (await Promise.all(categories.map((slug) => provider.listProducts(slug)))).flat();
  const cards = (await Promise.all(products.map((product) => cardFor(provider, season, product)))).filter(
    (card): card is ShopCard => card !== null,
  );
  const tierRank = { close: 0, good: 1 } as const;
  return cards.sort(
    (x, y) =>
      tierRank[x.match.tier!] - tierRank[y.match.tier!] ||
      x.match.distance! - y.match.distance! ||
      x.product.id.localeCompare(y.product.id),
  );
}

export interface VariantView {
  variant: ProductVariant;
  match: VariantMatch;
  offer: Offer | null;
}

export interface SeasonProduct {
  product: Product;
  /** In-palette variants, closest first. */
  suitable: VariantView[];
  /** Every other variant, with the reason it is not recommended. */
  other: VariantView[];
}

export async function getSeasonProduct(
  provider: ShopProvider,
  season: SeasonSlug,
  productId: string,
): Promise<SeasonProduct | null> {
  const product = await provider.getProduct(productId);
  if (!product) return null;
  const offers = await provider.getOffers(product.id, product.variants.map((variant) => variant.id));
  const offerFor = (variant: ProductVariant) => offerForVariant(offers, variant);

  const suitable = suitableVariants(season, product.variants).map(({ variant, match }) => ({
    variant,
    match,
    offer: offerFor(variant),
  }));
  const suitableIds = new Set(suitable.map(({ variant }) => variant.id));
  const other = product.variants
    .filter((variant) => !suitableIds.has(variant.id))
    .map((variant) => ({ variant, match: matchVariant(season, variant), offer: offerFor(variant) }));

  return { product, suitable, other };
}
