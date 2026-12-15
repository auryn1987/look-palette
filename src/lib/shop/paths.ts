import type { SeasonSlug } from "@/lib/seasons";
import type { ShopCategorySlug } from "./types";

/**
 * Shop URLs carry only a season, a category and a product or variant id:
 * never assessment answers, scores or anything else about the visitor.
 */
export function shopSeasonPath(season: SeasonSlug, category?: ShopCategorySlug, page = 1) {
  const query = new URLSearchParams();
  if (category) query.set("category", category);
  if (page > 1) query.set("page", String(page));
  const search = query.toString();
  return search ? `/shop/${season}?${search}` : `/shop/${season}`;
}

/** A `?page=` value: absent means 1; anything but 1–999 written plainly is invalid (null). */
export function parseShopPage(value: string | string[] | undefined) {
  if (value === undefined) return 1;
  return typeof value === "string" && /^[1-9]\d{0,2}$/.test(value) ? Number(value) : null;
}

export function shopProductPath(season: SeasonSlug, productId: string, variantId?: string) {
  const path = `/shop/${season}/product/${encodeURIComponent(productId)}`;
  return variantId ? `${path}?colour=${encodeURIComponent(variantId)}` : path;
}
