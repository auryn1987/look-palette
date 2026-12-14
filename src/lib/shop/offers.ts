/**
 * Which offers may be shown. An offer is publishable only if it is for exactly
 * this colourway (no provider substitution), verified in stock, new (never
 * second-hand), from an approved merchant, with a current USD price and, for
 * live offers, a fresh HTTPS destination. Anything else counts as no offer.
 *
 * Freshness: providers' prices, stock and buy links must be fetched before
 * they are shown (Channel3: "always refresh"; buy links are short-lived), so
 * live offers come from the request that renders the page and are never
 * cached. `OFFER_MAX_AGE_MS` only guards against an offer being reused by
 * mistake. Synthetic fixtures never link anywhere and are labelled as samples.
 */

import type { Offer, ProductVariant } from "./types";

/**
 * Merchants approved to appear in the shop. Only the synthetic sample
 * retailers exist so far; real merchants are added deliberately, one by one.
 */
export const approvedMerchantIds: readonly string[] = ["sample-retailer-a", "sample-retailer-b", "sample-retailer-c"];

function sameOptions(a: Record<string, string>, b: Record<string, string>) {
  return Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([key, value]) => b[key] === value);
}

/** Oldest a live offer may be when shown: it must come from the current request. */
export const OFFER_MAX_AGE_MS = 60_000;

export type OfferProblem =
  | "substituted" | "not-in-stock" | "not-new" | "merchant-not-approved"
  | "no-price" | "stale" | "no-destination" | "synthetic-link";

function isHttpsUrl(value: string | null) {
  try {
    return value !== null && new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}

/** Why an offer can't be shown, or null if it can. */
export function offerProblem(
  offer: Offer,
  variant: ProductVariant,
  merchants: readonly string[] = approvedMerchantIds,
  now: number = Date.now(),
): OfferProblem | null {
  if (offer.variantId !== variant.id || !sameOptions(offer.selectedOptions, variant.options)) return "substituted";
  if (offer.availability !== "in-stock") return "not-in-stock";
  if (offer.condition !== "new") return "not-new";
  if (!merchants.includes(offer.merchantId)) return "merchant-not-approved";
  const { price } = offer;
  if (!price || price.currency !== "USD" || !Number.isSafeInteger(price.amountMinor) || price.amountMinor <= 0) return "no-price";
  if (offer.synthetic) return offer.destination === null ? null : "synthetic-link";
  const fetchedAt = Date.parse(offer.fetchedAt);
  if (Number.isNaN(fetchedAt) || fetchedAt > now + 5_000 || now - fetchedAt > OFFER_MAX_AGE_MS) return "stale";
  if (!isHttpsUrl(offer.destination)) return "no-destination";
  return null;
}

/** The first publishable offer for exactly this colourway, or null. */
export function publishableOffer(
  offers: Offer[],
  variant: ProductVariant,
  merchants: readonly string[] = approvedMerchantIds,
  now: number = Date.now(),
) {
  return offers.find((offer) => offerProblem(offer, variant, merchants, now) === null) ?? null;
}
