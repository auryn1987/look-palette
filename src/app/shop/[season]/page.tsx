import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { AffiliateDisclosure } from "@/components/shop/affiliate-disclosure";
import { CategoryNav } from "@/components/shop/category-nav";
import { PaletteStrip } from "@/components/shop/palette-strip";
import { ProductCard } from "@/components/shop/product-card";
import { ShopPagination } from "@/components/shop/pagination";
import { ProductGridSkeleton } from "@/components/shop/product-grid-skeleton";
import { SeasonNav } from "@/components/shop/season-nav";
import { type SeasonSlug, isSeasonSlug, paletteGuidePath, seasons } from "@/lib/seasons";
import { axisLevelNames, paletteAxes, paletteCharacteristics } from "@/lib/seasons/compare";
import { getSeasonPalette } from "@/lib/seasons/palette";
import { isShopPreviewEnabled } from "@/lib/shop/access";
import { listSeasonPage } from "@/lib/shop/catalogue";
import { isShopCategory, shopCategories } from "@/lib/shop/categories";
import { parseShopPage, shopSeasonPath } from "@/lib/shop/paths";
import { type FixtureScenario, isFixtureScenario } from "@/lib/shop/provider";
import { getShopSources } from "@/lib/shop/sources";
import type { ShopCategorySlug } from "@/lib/shop/types";

// Offers (price, stock, buy link) are fetched for every request and never cached.
export const dynamic = "force-dynamic";

type Params = Promise<{ season: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { season } = await params;
  return isShopPreviewEnabled() && isSeasonSlug(season) ? { title: `Shop ${seasons[season].name} (preview)` } : {};
}

export default async function ShopSeasonPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  if (!isShopPreviewEnabled()) notFound();

  const { season } = await params;
  const query = await searchParams;
  if (!isSeasonSlug(season)) notFound();

  const categoryParam = typeof query.category === "string" ? query.category : undefined;
  if (categoryParam !== undefined && !isShopCategory(categoryParam)) notFound();
  const category = categoryParam;
  const requestedPage = parseShopPage(query.page);
  if (requestedPage === null) notFound();

  // Preview-only: ?state=empty or ?state=error shows those states for review.
  const scenario = isFixtureScenario(query.state) ? query.state : "normal";

  const { name } = seasons[season];
  const palette = getSeasonPalette(season);
  const characteristics = paletteCharacteristics(season);
  const categoryName = category ? shopCategories[category].name : "Clothing";

  return (
    <div className="shell space-y-8 py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="text-sm text-stone-600">
        <ol className="flex flex-wrap gap-2">
          <li>
            <Link className="underline underline-offset-4" href="/shop">
              Shop
            </Link>
            <span aria-hidden="true"> /</span>
          </li>
          <li aria-current="page">{name}</li>
        </ol>
      </nav>

      <header className="grid gap-6 lg:grid-cols-[1.2fr_1fr] lg:items-end">
        <div>
          <p className="eyebrow text-accent">Shop your palette</p>
          <h1 className="mt-2 text-4xl font-semibold text-balance sm:text-5xl">{name}</h1>
          <p className="mt-3 text-stone-700">
            {paletteAxes.map((axis) => axisLevelNames[axis][characteristics[axis]]).join(" · ")}
          </p>
          <p className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm font-semibold text-ink">
            <Link className="underline underline-offset-4" href={paletteGuidePath(season)}>
              Read the {name} palette guide
            </Link>
            <a className="underline underline-offset-4" href="#other-seasons">
              Change season
            </a>
          </p>
        </div>
        <div className="space-y-3">
          <PaletteStrip title="Palette colors" colours={palette.bestColors} />
          <PaletteStrip title="Palette neutrals" colours={palette.bestNeutrals} />
        </div>
      </header>

      <CategoryNav season={season} category={category} />

      <section aria-labelledby="results-heading" className="space-y-4">
        <h2 id="results-heading" className="text-2xl font-semibold">
          {categoryName} in {name} colors
        </h2>
        {/* Validation happens above, before streaming starts, so bad URLs are real 404s. */}
        <Suspense fallback={<ProductGridSkeleton />}>
          <ProductResults season={season} category={category} categoryName={categoryName} scenario={scenario} page={requestedPage} />
        </Suspense>
      </section>

      <SeasonNav season={season} category={category} />
    </div>
  );
}

async function ProductResults({
  season,
  category,
  categoryName,
  scenario,
  page: requestedPage,
}: {
  season: SeasonSlug;
  category?: ShopCategorySlug;
  categoryName: string;
  scenario: FixtureScenario;
  page: number;
}) {
  const sources = getShopSources({ scenario });
  const { provider } = sources;
  // Out-of-range pages show the last page; only that page's products are fetched.
  const { cards, page, pageCount } = await listSeasonPage(sources, season, { category, page: requestedPage });
  const { name } = seasons[season];

  if (cards.length === 0 && pageCount > 1) {
    // Every product on this page is unavailable right now; the others may not be.
    return (
      <>
        <div className="surface rounded-3xl p-6 sm:p-8">
          <p className="text-lg font-semibold">Nothing on this page is available right now</p>
          <p className="mt-2 leading-7 text-stone-700">Try another page, or check back later.</p>
        </div>
        <ShopPagination season={season} category={category} page={page} pageCount={pageCount} />
      </>
    );
  }

  if (cards.length === 0) {
    return (
      <div className="surface rounded-3xl p-6 sm:p-8">
        <p className="text-lg font-semibold">
          No {categoryName.toLowerCase()} in {name} colors yet
        </p>
        <p className="mt-2 leading-7 text-stone-700">
          We hand-pick colors for each palette, so some categories are still filling up.
          Try another category or a related season.
        </p>
        {category ? (
          <Link className="button-outline mt-5" href={shopSeasonPath(season)}>
            See all {name} clothing
          </Link>
        ) : null}
      </div>
    );
  }

  return (
    <>
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <AffiliateDisclosure preview={provider.synthetic} />
        <p className="shrink-0 text-sm text-stone-600">
          {cards.length} {cards.length === 1 ? "product" : "products"}
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-4">
        {cards.map((card) => (
          <li key={card.product.id}>
            <ProductCard card={card} season={season} />
          </li>
        ))}
      </ul>
      <ShopPagination season={season} category={category} page={page} pageCount={pageCount} />
    </>
  );
}
