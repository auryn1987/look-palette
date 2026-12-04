import type { ShopCategorySlug } from "./types";

export { shopCategorySlugs } from "./types";

export const shopCategories: Record<ShopCategorySlug, { name: string; description: string }> = {
  tops: { name: "Tops", description: "T-shirts, shirts and blouses" },
  knitwear: { name: "Knitwear", description: "Sweaters and cardigans" },
  dresses: { name: "Dresses", description: "Day and occasion dresses" },
  outerwear: { name: "Outerwear", description: "Coats and jackets" },
  bottoms: { name: "Bottoms", description: "Trousers, jeans and skirts" },
  accessories: { name: "Accessories", description: "Scarves and bags" },
};

export function isShopCategory(value: string): value is ShopCategorySlug {
  return Object.hasOwn(shopCategories, value);
}
