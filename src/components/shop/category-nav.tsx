import Link from "next/link";
import type { SeasonSlug } from "@/lib/seasons";
import { shopCategories, shopCategorySlugs } from "@/lib/shop/categories";
import { shopSeasonPath } from "@/lib/shop/paths";
import type { ShopCategorySlug } from "@/lib/shop/types";

/** Category links. Scrolls sideways on small screens instead of wrapping into a wall. */
export function CategoryNav({ season, category }: { season: SeasonSlug; category?: ShopCategorySlug }) {
  const items: { slug?: ShopCategorySlug; name: string }[] = [
    { name: "All" },
    ...shopCategorySlugs.map((slug) => ({ slug, name: shopCategories[slug].name })),
  ];

  return (
    <nav aria-label="Clothing categories" className="-mx-(--page-padding) overflow-x-auto px-(--page-padding) sm:mx-0 sm:px-0">
      <ul className="flex w-max gap-2 pb-1 sm:w-auto sm:flex-wrap">
        {items.map((item) => {
          const current = item.slug === category;
          return (
            // Colour is set on the <li>: the global `a { color: inherit }` rule
            // is unlayered, so it beats text utilities on the link itself.
            <li key={item.name} className={current ? "text-white" : "text-stone-800"}>
              <Link
                href={shopSeasonPath(season, item.slug)}
                aria-current={current ? "page" : undefined}
                className={`inline-flex min-h-11 items-center whitespace-nowrap border px-4 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink ${
                  current ? "border-ink bg-ink" : "border-ink/20 bg-white hover:border-ink"
                }`}
              >
                {item.name}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
