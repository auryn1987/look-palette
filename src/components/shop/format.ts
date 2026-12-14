import { describeColor } from "@/lib/color-description";
import type { Offer } from "@/lib/shop/types";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });

export function formatPrice(price: Offer["price"]) {
  return price ? usd.format(price.amountMinor / 100) : "Price unavailable";
}

export const availabilityLabels: Record<Offer["availability"], string> = {
  "in-stock": "In stock",
  "out-of-stock": "Out of stock",
  unknown: "Stock unknown",
};

/**
 * Plain color name for shop copy, in American English. The shared
 * `describeColor` (used by the live palette tools) is left unchanged.
 */
export function colorName(hex: string) {
  return describeColor(hex).replace(/grey/g, "gray");
}
