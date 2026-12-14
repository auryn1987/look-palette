import Link from "next/link";
import { type SeasonSlug, seasonFamilies, seasonSlugs, seasons } from "@/lib/seasons";
import { relatedSeasons } from "@/lib/seasons/compare";
import { shopSeasonPath } from "@/lib/shop/paths";
import type { ShopCategorySlug } from "@/lib/shop/types";

const familyNames = { spring: "Spring", summer: "Summer", autumn: "Autumn", winter: "Winter" } as const;

/**
 * Switch season without retaking the assessment. Keeps the current category.
 * Related seasons (sister, then wheel neighbours) come first; every season is
 * one disclosure away.
 */
export function SeasonNav({ season, category }: { season: SeasonSlug; category?: ShopCategorySlug }) {
  const chip =
    "inline-flex min-h-11 items-center rounded-full border border-line bg-white px-4 text-sm font-medium text-stone-800 hover:border-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink";

  // A sister season can also be a wheel neighbor: list each season once, never the current one.
  const related = [...new Set(relatedSeasons(season))].filter((slug) => slug !== season);

  return (
    <nav id="other-seasons" aria-label="Other seasons" className="space-y-3 border-t border-line pt-8">
      <p className="text-sm font-semibold text-stone-700">Not quite right? Try a related season:</p>
      <ul className="flex flex-wrap gap-2">
        {related.map((slug) => (
          <li key={slug}>
            <Link className={chip} href={shopSeasonPath(slug, category)}>
              {seasons[slug].name}
            </Link>
          </li>
        ))}
      </ul>
      <details className="group">
        <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-ink underline underline-offset-4">
          All 12 seasons
          <span aria-hidden="true" className="transition group-open:rotate-180">▾</span>
        </summary>
        <div className="mt-3 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {seasonFamilies.map((family) => (
            <div key={family}>
              <p className="eyebrow text-accent">{familyNames[family]}</p>
              <ul className="mt-2 space-y-1">
                {seasonSlugs
                  .filter((slug) => seasons[slug].family === family)
                  .map((slug) => (
                    <li key={slug}>
                      <Link
                        className="inline-flex min-h-9 items-center text-sm text-stone-800 underline-offset-4 hover:underline aria-[current=page]:font-semibold"
                        href={shopSeasonPath(slug, category)}
                        aria-current={slug === season ? "page" : undefined}
                      >
                        {seasons[slug].name}
                      </Link>
                    </li>
                  ))}
              </ul>
            </div>
          ))}
        </div>
      </details>
    </nav>
  );
}
