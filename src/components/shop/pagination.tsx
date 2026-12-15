import Link from "next/link";
import type { SeasonSlug } from "@/lib/seasons";
import { shopSeasonPath } from "@/lib/shop/paths";
import type { ShopCategorySlug } from "@/lib/shop/types";

/**
 * Previous and next pages of a season's products. Each page fetches offers
 * only for its own products, so paging never loads a whole catalogue.
 */
export function ShopPagination({ season, category, page, pageCount }: { season: SeasonSlug; category?: ShopCategorySlug; page: number; pageCount: number }) {
  if (pageCount <= 1) return null;
  const link = "inline-flex min-h-11 items-center rounded-full border border-ink/20 bg-white px-4 text-sm font-medium text-stone-800 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

  return (
    <nav aria-label="Product pages" className="flex items-center justify-between gap-3 border-t border-line pt-5">
      {page > 1 ? (
        <Link className={link} href={shopSeasonPath(season, category, page - 1)} rel="prev">
          <span aria-hidden="true">&larr;&nbsp;</span>Previous
        </Link>
      ) : (
        <span />
      )}
      <p className="text-sm text-stone-600" aria-current="page">
        Page {page} of {pageCount}
      </p>
      {page < pageCount ? (
        <Link className={link} href={shopSeasonPath(season, category, page + 1)} rel="next">
          Next<span aria-hidden="true">&nbsp;&rarr;</span>
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
