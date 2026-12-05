import type { SeasonSlug } from "@/lib/seasons";
import type { ShopCategorySlug } from "./types";

/**
 * Shop URLs carry only a season, a category and a product or variant id:
 * never assessment answers, scores or anything else about the visitor.
 */
export function shopSeasonPath(season: SeasonSlug, category?: ShopCategorySlug) {
  return category ? `/shop/${season}?category=${category}` : `/shop/${season}`;
}

export function shopProductPath(season: SeasonSlug, productId: string, variantId?: string) {
  const path = `/shop/${season}/product/${encodeURIComponent(productId)}`;
  return variantId ? `${path}?colour=${encodeURIComponent(variantId)}` : path;
}
