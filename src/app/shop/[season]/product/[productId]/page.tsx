import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GarmentImage } from "@/components/shop/garment-image";
import { OfferPanel } from "@/components/shop/offer-panel";
import { ReviewBadge } from "@/components/shop/review-badge";
import { describeColor } from "@/lib/color-description";
import { isSeasonSlug, seasons } from "@/lib/seasons";
import { isShopPreviewEnabled } from "@/lib/shop/access";
import { type VariantView, getSeasonProduct } from "@/lib/shop/catalogue";
import { shopCategories } from "@/lib/shop/categories";
import { getCurationLedger } from "@/lib/shop/fixture-curation";
import { shopProductPath, shopSeasonPath } from "@/lib/shop/paths";
import { getShopProvider } from "@/lib/shop/provider";

type Params = Promise<{ season: string; productId: string }>;
type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export function generateMetadata(): Metadata {
  return isShopPreviewEnabled() ? { title: "Product (preview)" } : {};
}

function Swatch({ hex }: { hex?: string }) {
  return hex ? (
    <span aria-hidden="true" className="size-6 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: hex }} />
  ) : (
    <span aria-hidden="true" className="size-6 shrink-0 rounded-full border border-dashed border-stone-400" />
  );
}

export default async function ShopProductPage({ params, searchParams }: { params: Params; searchParams: SearchParams }) {
  if (!isShopPreviewEnabled()) notFound();

  const { season, productId } = await params;
  const { colour } = await searchParams;
  if (!isSeasonSlug(season)) notFound();

  // Only colourways a person approved for this season, with a publishable offer.
  const result = await getSeasonProduct(getShopProvider(), getCurationLedger(), season, decodeURIComponent(productId));
  if (!result) notFound();

  const { product, approved } = result;
  const { name } = seasons[season];
  // An unknown, unreviewed or unapproved colour in the URL falls back to the first approved one.
  const selected = approved.find((view) => view.variant.id === colour) ?? approved[0];
  const colours = selected.variant.colour?.colours ?? [];
  const shownColours = colours.filter((c, index) => index === 0 || c.coverage >= 0.15);
  const alsoFor = selected.seasons.filter((slug) => slug !== season);
  const category = shopCategories[product.category];

  const variantLink = (view: VariantView) => (
    <Link
      href={shopProductPath(season, product.id, view.variant.id)}
      aria-current={view === selected ? "true" : undefined}
      replace
      scroll={false}
      className="flex min-h-11 items-center gap-3 rounded-2xl border border-transparent px-3 py-2 text-sm hover:border-line aria-[current=true]:border-ink aria-[current=true]:bg-white focus-visible:outline-2 focus-visible:outline-ink"
    >
      <Swatch hex={view.variant.colour?.colours[0]?.hex} />
      <span className="font-medium">{view.variant.merchantColourName}</span>
    </Link>
  );

  return (
    <div className="shell space-y-8 py-8 sm:py-12">
      <nav aria-label="Breadcrumb" className="text-sm text-stone-600">
        <ol className="flex flex-wrap gap-2">
          <li>
            <Link className="underline underline-offset-4" href="/shop">Shop</Link>
            <span aria-hidden="true"> /</span>
          </li>
          <li>
            <Link className="underline underline-offset-4" href={shopSeasonPath(season)}>{name}</Link>
            <span aria-hidden="true"> /</span>
          </li>
          <li>
            <Link className="underline underline-offset-4" href={shopSeasonPath(season, product.category)}>
              {category.name}
            </Link>
            <span aria-hidden="true"> /</span>
          </li>
          <li aria-current="page">{product.title}</li>
        </ol>
      </nav>

      {/* grid-cols-1 (minmax(0, 1fr)) and min-w-0 stop the illustration widening the column in WebKit. */}
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
        <div className="flex aspect-[4/3] min-w-0 items-center justify-center rounded-4xl bg-stone-100 p-6 sm:aspect-square sm:p-10 lg:sticky lg:top-28">
          <GarmentImage
            id={`detail-${selected.variant.id}`}
            category={product.category}
            colours={colours}
            label={`Sample illustration of the ${product.title} in ${selected.variant.merchantColourName}`}
            className="h-full w-full"
          />
        </div>

        <div className="min-w-0 space-y-6">
          <div>
            <p className="text-sm text-stone-600">{product.brand}</p>
            <h1 className="mt-1 text-3xl font-semibold text-balance sm:text-4xl">{product.title}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-stone-800">
              <span>
                Colour: <span className="font-semibold">{selected.variant.merchantColourName}</span>
              </span>
              <ReviewBadge seasonName={name} />
            </p>
          </div>

          <section aria-labelledby="colours-heading" className="space-y-3">
            <h2 id="colours-heading" className="text-lg font-semibold">
              Colours reviewed for {name}
            </h2>
            <ul className="grid gap-1 sm:grid-cols-2">
              {approved.map((view) => (
                <li key={view.variant.id}>{variantLink(view)}</li>
              ))}
            </ul>
            {approved.length < product.variants.length ? (
              <p className="text-sm text-stone-600">
                This product comes in other colours too. We only show the ones our team has approved for {name}.
              </p>
            ) : null}
          </section>

          <section aria-labelledby="why-heading" className="space-y-2">
            <h2 id="why-heading" className="text-lg font-semibold">
              About this colour
            </h2>
            <p className="text-sm leading-6 text-stone-700">
              Our team compared this colourway with the {name} palette and approved it.
            </p>
            <ul className="flex flex-wrap gap-4 pt-1 text-sm text-stone-700">
              {shownColours.map((c) => (
                <li key={c.hex} className="flex items-center gap-2">
                  <Swatch hex={c.hex} />
                  <span>
                    {describeColor(c.hex)}
                    {shownColours.length > 1 ? ` (${Math.round(c.coverage * 100)}%)` : ""}
                  </span>
                </li>
              ))}
            </ul>
            {alsoFor.length > 0 ? (
              <p className="text-sm text-stone-700">
                Also reviewed for{" "}
                {alsoFor.map((slug, index) => (
                  <span key={slug}>
                    {index > 0 ? (index === alsoFor.length - 1 ? " and " : ", ") : ""}
                    <Link
                      className="underline underline-offset-4"
                      href={shopProductPath(slug, product.id, selected.variant.id)}
                    >
                      {seasons[slug].name}
                    </Link>
                  </span>
                ))}
                .
              </p>
            ) : null}
            <p className="text-xs leading-5 text-stone-600">
              A colour guide, not a guarantee: screens, lighting and fabrics change how colours look.
            </p>
          </section>

          <OfferPanel offer={selected.offer} colourName={selected.variant.merchantColourName} />
        </div>
      </div>
    </div>
  );
}
