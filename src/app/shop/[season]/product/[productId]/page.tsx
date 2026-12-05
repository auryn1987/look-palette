import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { GarmentImage } from "@/components/shop/garment-image";
import { MatchBadge } from "@/components/shop/match-badge";
import { OfferPanel } from "@/components/shop/offer-panel";
import { describeColor } from "@/lib/color-description";
import { isSeasonSlug, seasons } from "@/lib/seasons";
import { isShopPreviewEnabled } from "@/lib/shop/access";
import { type VariantView, getSeasonProduct } from "@/lib/shop/catalogue";
import { shopCategories } from "@/lib/shop/categories";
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

  const result = await getSeasonProduct(getShopProvider(), season, decodeURIComponent(productId));
  if (!result) notFound();

  const { product, suitable, other } = result;
  const { name } = seasons[season];
  const all: VariantView[] = [...suitable, ...other];
  // An explicitly chosen colour is honoured even if it is outside the
  // palette, and then labelled as such. Otherwise show the closest match.
  const selected = all.find((view) => view.variant.id === colour) ?? suitable[0] ?? all[0];
  if (!selected) notFound();
  const inPalette = selected.match.status === "recommended";
  const colours = selected.variant.colour?.colours ?? [];
  const category = shopCategories[product.category];

  const variantLink = (view: VariantView) => (
    <Link
      href={shopProductPath(season, product.id, view.variant.id)}
      aria-current={view === selected ? "true" : undefined}
      replace
      scroll={false}
      className="flex min-h-11 items-center gap-3 rounded-2xl border border-transparent px-3 py-2 text-sm hover:border-line aria-[current=true]:border-ink aria-[current=true]:bg-white focus-visible:outline-2 focus-visible:outline-brand"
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

      <div className="grid gap-8 lg:grid-cols-2">
        <div className="flex aspect-[4/3] items-center justify-center rounded-4xl bg-stone-100 p-6 sm:aspect-square sm:p-10 lg:sticky lg:top-28">
          <GarmentImage
            id={`detail-${selected.variant.id}`}
            category={product.category}
            colours={colours}
            label={`Sample illustration of the ${product.title} in ${selected.variant.merchantColourName}`}
            className="h-full w-full"
          />
        </div>

        <div className="space-y-6">
          <div>
            <p className="text-sm text-stone-600">{product.brand}</p>
            <h1 className="mt-1 text-3xl font-semibold text-balance sm:text-4xl">{product.title}</h1>
            <p className="mt-3 flex flex-wrap items-center gap-2 text-stone-800">
              <span>
                Colour: <span className="font-semibold">{selected.variant.merchantColourName}</span>
              </span>
              {inPalette ? <MatchBadge tier={selected.match.tier!} /> : null}
            </p>
          </div>

          {inPalette ? null : (
            <div role="note" className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm leading-6 text-amber-950">
              <p className="font-semibold">
                {selected.match.status === "needs-review"
                  ? `We can’t yet say whether ${selected.variant.merchantColourName} suits ${name}.`
                  : `${selected.variant.merchantColourName} is not in the ${name} palette.`}
              </p>
              <p className="mt-1">{selected.match.reasons[0]}</p>
            </div>
          )}

          <section aria-labelledby="colours-heading" className="space-y-3">
            <h2 id="colours-heading" className="text-lg font-semibold">
              Colours in the {name} palette
            </h2>
            {suitable.length > 0 ? (
              <ul className="grid gap-1 sm:grid-cols-2">
                {suitable.map((view) => (
                  <li key={view.variant.id}>{variantLink(view)}</li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-stone-700">None of this product’s colours are in the {name} palette.</p>
            )}
            {other.length > 0 ? (
              <details className="group">
                <summary className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-brand underline underline-offset-4">
                  {other.length} other {other.length === 1 ? "colour" : "colours"}, not recommended for {name}
                </summary>
                <ul className="mt-2 grid gap-1 sm:grid-cols-2">
                  {other.map((view) => (
                    <li key={view.variant.id}>{variantLink(view)}</li>
                  ))}
                </ul>
              </details>
            ) : null}
          </section>

          {inPalette ? (
            <section aria-labelledby="why-heading" className="space-y-2">
              <h2 id="why-heading" className="text-lg font-semibold">
                Why this colour
              </h2>
              <ul className="list-disc space-y-1 pl-5 text-sm leading-6 text-stone-700">
                {selected.match.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
              <ul className="flex flex-wrap gap-4 pt-1 text-sm text-stone-700">
                {selected.match.colours
                  .filter((c) => c.role !== "ignored" && c.nearest)
                  .map((c) => (
                    <li key={c.hex} className="flex items-center gap-2">
                      <Swatch hex={c.hex} />
                      <span aria-hidden="true">≈</span>
                      <Swatch hex={c.nearest!.hex} />
                      <span>
                        {describeColor(c.hex)} ≈ palette {c.nearest!.name}
                      </span>
                    </li>
                  ))}
              </ul>
              <p className="text-xs leading-5 text-stone-600">
                A colour guide, not a guarantee: screens, lighting and fabrics change how colours look.
              </p>
            </section>
          ) : null}

          {inPalette ? (
            <OfferPanel offer={selected.offer} colourName={selected.variant.merchantColourName} />
          ) : (
            // No retailer hand-off for a colour outside the palette: a buy
            // button here would be a recommendation.
            <div className="surface rounded-3xl p-5 text-sm leading-6 text-stone-700">
              <p>We only link to retailers for colours in the {name} palette.</p>
              {suitable[0] ? (
                <Link
                  className="button-outline mt-4"
                  href={shopProductPath(season, product.id, suitable[0].variant.id)}
                  replace
                  scroll={false}
                >
                  See it in {suitable[0].variant.merchantColourName}
                </Link>
              ) : null}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
