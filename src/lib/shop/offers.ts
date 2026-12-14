/**
 * Which offers may be shown. An offer is publishable only if it is for exactly
 * this colourway (no provider substitution), verified in stock, new (never
 * second-hand) and from an approved merchant. Anything else counts as no offer.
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

/** Why an offer can't be shown, or null if it can. */
export function offerProblem(offer: Offer, variant: ProductVariant, merchants: readonly string[] = approvedMerchantIds) {
  if (offer.variantId !== variant.id || !sameOptions(offer.selectedOptions, variant.options)) return "substituted";
  if (offer.availability !== "in-stock") return "not-in-stock";
  if (offer.condition !== "new") return "not-new";
  if (!merchants.includes(offer.merchantId)) return "merchant-not-approved";
  return null;
}

/** The first publishable offer for exactly this colourway, or null. */
export function publishableOffer(offers: Offer[], variant: ProductVariant, merchants: readonly string[] = approvedMerchantIds) {
  return offers.find((offer) => offerProblem(offer, variant, merchants) === null) ?? null;
}
