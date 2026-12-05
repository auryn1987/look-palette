import Link from "next/link";
import { describeColor } from "@/lib/color-description";
import type { SeasonSlug } from "@/lib/seasons";
import type { ShopCard } from "@/lib/shop/catalogue";
import { shopProductPath } from "@/lib/shop/paths";
import { formatPrice } from "./format";
import { GarmentImage } from "./garment-image";
import { MatchBadge } from "./match-badge";

/**
 * One product, shown in one specific in-palette colourway. The whole card is
 * clickable, but only the title is a link, so screen readers hear one link
 * per product with a meaningful name.
 */
export function ProductCard({ card, season }: { card: ShopCard; season: SeasonSlug }) {
  const { product, variant, match, offer, otherSuitableCount } = card;
  const colours = variant.colour?.colours ?? [];
  const main = colours[0]?.hex;

  return (
    <article className="surface group relative flex h-full flex-col overflow-hidden rounded-3xl focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-brand">
      <div className="flex aspect-square items-center justify-center bg-stone-100 p-6">
        <GarmentImage
          id={variant.id}
          category={product.category}
          colours={colours}
          label={`Sample illustration of the ${product.title} in ${variant.merchantColourName}`}
          className="h-full w-full transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex flex-1 flex-col gap-2 p-4">
        <MatchBadge tier={match.tier!} />
        <h3 className="text-base font-semibold leading-snug text-stone-950">
          <Link
            href={shopProductPath(season, product.id, variant.id)}
            className="after:absolute after:inset-0 focus-visible:outline-none"
          >
            {product.title}
            <span className="sr-only">, {variant.merchantColourName}</span>
          </Link>
        </h3>
        <p className="flex items-center gap-2 text-sm text-stone-700">
          {main ? (
            <span aria-hidden="true" className="size-4 shrink-0 rounded-full border border-black/20" style={{ backgroundColor: main }} />
          ) : null}
          <span>
            Shown in <span className="font-medium">{variant.merchantColourName}</span>
            {main ? <span className="sr-only"> ({describeColor(main)})</span> : null}
          </span>
        </p>
        <p className="text-sm leading-6 text-stone-600">{match.reasons[0]}</p>
        {otherSuitableCount > 0 ? (
          <p className="text-sm text-stone-600">
            +{otherSuitableCount} more {otherSuitableCount === 1 ? "colour" : "colours"} in your palette
          </p>
        ) : null}
        <div className="mt-auto flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-t border-dashed border-line pt-3 text-sm">
          <span>
            <span className="font-semibold text-stone-900">{formatPrice(offer.price)}</span>{" "}
            <span className="text-stone-600">at {offer.merchant}</span>
          </span>
          {offer.synthetic ? (
            <span className="rounded bg-amber-100 px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-900">
              Sample
            </span>
          ) : null}
        </div>
      </div>
    </article>
  );
}
