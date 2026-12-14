import type { Offer } from "@/lib/shop/types";
import { AffiliateDisclosure } from "./affiliate-disclosure";
import { availabilityLabels, formatPrice } from "./format";

/**
 * Retailer hand-off for one variant. At launch, `destination` is a fresh
 * affiliate URL opened in a new tab with rel="sponsored noopener". Until a
 * launch is approved (T15.4 step G) no page enables links: the preview never
 * has one, and live staging shows the offer with the button disabled.
 */
export function OfferPanel({ offer, colourName, linksEnabled = false }: { offer: Offer | null; colourName: string; linksEnabled?: boolean }) {
  if (!offer) {
    return (
      <div className="surface rounded-3xl p-5">
        <p className="font-semibold">No retailer currently lists this color.</p>
      </div>
    );
  }

  const live = linksEnabled && Boolean(offer.destination) && !offer.synthetic;

  return (
    <section aria-labelledby="offer-heading" className="surface space-y-4 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id="offer-heading" className="text-lg font-semibold">
          Where to buy in {colourName}
        </h2>
        {offer.synthetic ? (
          <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide text-amber-900">
            Sample offer, not real
          </span>
        ) : null}
      </div>
      <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
        <dt className="text-stone-600">Retailer</dt>
        <dd className="font-medium">{offer.merchant}</dd>
        <dt className="text-stone-600">Price</dt>
        <dd className="font-medium">{formatPrice(offer.price)}</dd>
        <dt className="text-stone-600">Stock</dt>
        <dd className="font-medium">{availabilityLabels[offer.availability]}</dd>
      </dl>
      {live ? (
        <a className="button-primary w-full" href={offer.destination!} target="_blank" rel="sponsored noopener">
          View at {offer.merchant}
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      ) : (
        <div>
          <button type="button" className="button-primary w-full cursor-not-allowed opacity-60" disabled aria-describedby="offer-disabled">
            View at retailer
          </button>
          <p id="offer-disabled" className="mt-2 text-sm text-stone-600">
            {offer.synthetic ? "Retailer links are turned off in this preview." : "Retailer links are turned off during testing."}
          </p>
        </div>
      )}
      <AffiliateDisclosure preview={offer.synthetic} />
    </section>
  );
}
