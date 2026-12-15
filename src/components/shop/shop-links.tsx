import Link from "next/link";
import type { SeasonSlug } from "@/lib/seasons";
import { shopSeasonPath } from "@/lib/shop/paths";

/**
 * Entry points into the shop from the rest of the site. Each caller renders
 * these only when `isShopPreviewEnabled()` is true, decided on the server and
 * passed down as a prop to client components, so production shows none of
 * them until shopping launches (tests/public-content.test.ts).
 */

/** The header's "Shop" item. */
export const shopNavLink = { href: "/shop", label: "Shop" } as const;

/** A quiet "Shop {season} colors" link, e.g. under an assessment result. */
export function ShopSeasonLink({ season, name, className = "" }: { season: SeasonSlug; name: string; className?: string }) {
  return (
    <Link
      className={`inline-flex min-h-11 items-center justify-center px-3 text-sm font-semibold text-stone-800 underline underline-offset-4 hover:text-ink ${className}`}
      href={shopSeasonPath(season)}
    >
      Shop {name} colors
    </Link>
  );
}

/** The palette guide's closing panel: from the palette to clothes in it. */
export function ShopPalettePanel({ season, name }: { season: SeasonSlug; name: string }) {
  return (
    <section aria-labelledby="shop-palette-heading" className="surface flex flex-col gap-4 rounded-4xl p-6 sm:flex-row sm:items-center sm:justify-between sm:p-8">
      <div>
        <p className="eyebrow text-accent">Shop your palette</p>
        <h2 id="shop-palette-heading" className="mt-2 text-2xl font-semibold">
          Clothes in {name} colors
        </h2>
        <p className="mt-2 leading-7 text-stone-700">Each product is shown in a colorway picked for {name}.</p>
      </div>
      <Link className="button-primary shrink-0" href={shopSeasonPath(season)}>
        Shop {name}
      </Link>
    </section>
  );
}
