# Channel3 readiness — read-only review

Reviewed 2026-12-05 against Channel3's public documentation and Publisher
Terms. No account, API key, request or credit was used. The docs
(`docs.trychannel3.com`) and `trychannel3.com` now redirect to `channel3.ai`.
The API base is still `https://api.trychannel3.com`.

Not read: the Advertiser Terms (`channel3.ai/terms/advertisers`). The
pricing page at `trychannel3.com/pricing` returned 404, so pricing comes from
`channel3.ai/docs/pricing.md`.

Legend: ✅ explicitly stated · ⚠️ partly stated or inconsistent · ❓ not addressed.

> **Update 2026-12-14 (T15.2):** the owner approved small, bounded, local
> experiments with a dedicated development key. What the live API actually
> did is recorded in §8. The written answers in §6 are still outstanding,
> and §7 has been revised accordingly.

## 1. API surface

| Topic | Finding | Source |
| --- | --- | --- |
| Search | ✅ `POST /v1/search`, header `x-api-key`. Body: `query`, `image_url`, `base64_image`, `page_token`, `limit` (default 20, max 30), `filters`, `config`. Pages up to 500 products. Each page token request costs a credit. | [search guide](https://channel3.ai/docs/guides/search.md), [API ref](https://channel3.ai/docs/api-reference/v1/search.md) |
| Search filters | ⚠️ `price`, `availability`, `gender`, `category_ids`, `brand_ids`, `website_ids`, `attributes`, `colors` (**Beta**), `conditions`, `age`. Defaults: new and in stock. The guide and schema disagree on the shape of `category` and `colors`, and on the availability values. | same |
| Product detail | ✅ `GET /v1/products/{product_id}`, with `country`, `currency`, `website_ids`, `language`. | [product-detail ref](https://channel3.ai/docs/api-reference/v1/product-detail.md) |
| Product fields | ✅ `id`, `title`, `description`, `brands`, `images`, `category`, `gender`, `materials`, `colors`, `offers[]`, `variants`, `structured_attributes`, `ratings`. | [response overview](https://channel3.ai/docs/guides/response-overview.md) |
| Colour field | ⚠️ Channel3 computes `colors` itself ("a color of the cleaned main product image"). That is a product-level value from one image, **not** per variant. | [search ref](https://channel3.ai/docs/api-reference/v1/search.md) |

## 2. Variants

| Topic | Finding |
| --- | --- |
| Shape | ✅ `variants.options[]` has a `name` (such as "Color") and `values[]` (`label`, `exists`, `available`, `thumbnail_url`, `product_id`). `variants.selected[]` gives the current selection. ([variants](https://channel3.ai/docs/variants)) |
| Selection | ✅ Product detail with `option_<Name>=<Label>`, e.g. `option_Color=Sage`. The product fields (title, price, image, offers) then update to that variant. **Selection may be relaxed**, so always read `variants.selected`. ([changelog](https://channel3.ai/docs/changelog/announcements/update-6-variants-how-to.md)) ⚠️ `option_*` is not in the OpenAPI parameter list. |
| Search vs detail | ✅ `available` is always `null` in search and populated only on product detail. Only detail honours a selection. |
| Variant image | ⚠️ Only a `thumbnail_url` per option value is documented. A per-variant main image is implied, not stated. |
| Variant-specific buy link | ❓ Detail "filters offers down to … the provided selection", but the docs don't say whether the offer URL lands on that colourway at the retailer. |

**Design consequence:** our `ProductVariant.options` stores the
`{ Color: label }` selection. On display we call product detail with
`option_Color=<label>` and verify that `variants.selected` returned the same
colour before showing price, stock or a link. If it doesn't match, the card
is hidden. This is the "actual available product colour" check.

## 3. Price, stock and links

| Topic | Finding |
| --- | --- |
| Freshness | ✅ "Prices, availability, offers — Always refresh before showing to users." Refresh using product detail at load time. ([caching](https://channel3.ai/docs/guides/caching.md)) No per-response timestamp is documented. |
| Buy links | ✅ `https://www.buy.trychannel3.com/...` redirects to the merchant with attribution. Offer URLs are "short-lived and must be fetched fresh before presenting to users". ([product guide](https://channel3.ai/docs/guides/product.md), [caching](https://channel3.ai/docs/guides/caching.md)) |
| Attribution | ✅ An optional `x-user-id` is appended to buy URLs. **We will not send one.** It would be a per-visitor identifier sent to a third party. |
| Rewriting or cloaking links | ❓ Not addressed. We will not rewrite or proxy them. |
| Disclosure | ✅ Publishers "must clearly and conspicuously disclose, near those links". Suggested wording: "We may earn a commission when you buy through links on this page." ([Publisher Terms §9](https://channel3.ai/terms), [commissions](https://channel3.ai/docs/commissions.md)) |

## 4. Cost and limits

| Topic | Finding |
| --- | --- |
| Credits | ✅ 1,000 free credits a month, then **$0.007 per credit**. Search, browse, image search, similar and lookup cost 1 credit each. **Product detail (`/products`) and `/categories` are free.** ([pricing](https://channel3.ai/docs/pricing.md)) |
| Rate limits | ✅ Default plan: 10/s search, 5/s lookup, **10,000 requests a day**. Higher tiers exist. A 429 comes with `Retry-After: 5`. ([rate limits](https://channel3.ai/docs/faq/rate-limits.md)) |
| Spend caps | ❓ No hard spend cap or budget alert is documented. Usage (`GET /v1/reporting/usage`) gives request counts, not spend. ([billing FAQ](https://channel3.ai/docs/faq/billing-and-credits.md)) **We must enforce caps ourselves.** |
| Revenue share | ✅ "Our take rate starts at 50%" and may change. The rate shown in the API is before Channel3's take. Payouts go through Stripe after the retailer's return window, and approval can take up to 90 days. ([Publisher Terms §9](https://channel3.ai/terms)) |

**Cost model of the proposed design.** Live display uses only **free**
product-detail calls on a curated list of product ids. Paid search is used
offline, by a person, to find candidates: a few hundred credits a month, so
within the free 1,000. The real constraint is the **10,000-requests-a-day**
quota on detail calls, which is why we need short-lived caching (§6).

## 5. Images, caching and derived data

| Topic | Finding |
| --- | --- |
| Displaying images | ✅ Publishers may display "Customer Output", including to end customers in their applications. ([Publisher Terms §8](https://channel3.ai/terms)) |
| Hotlinking vs re-hosting | ❓ Not addressed. `images[].url` may be merchant-hosted and `cleaned_url` is on Channel3's CDN. |
| Image caching | ⚠️ The docs list "Assume image URLs … are permanent" under *Don't*. Short caches (minutes to hours) of presentational data are acceptable. ([caching](https://channel3.ai/docs/guides/caching.md)) |
| Catalogue caching | ✅ Product ids and category slugs may be cached indefinitely. Prohibited: "Cache, store, or redistribute a significant portion of the Channel3 product catalog or Customer Output" (§7). "Significant" is **not defined**. |
| ML training | ✅ Prohibited: using Customer Output "to train, fine-tune, or otherwise improve a machine-learning or language model" (§7). |
| Derived colour tags (our hex values per variant) | ❓ Not addressed. |
| Analysing product images for colour | ❓ Not addressed. Deterministic pixel analysis is not ML training, but that reading needs confirming. |
| Who grants rights | ⚠️ Channel3 grants a revocable licence to use the Services (§4). "We and our licensors and merchants retain all right, title, and interest in … the product data" (§8). The terms don't say whether publishers need **merchant** permission too. |

## 6. Questions for Channel3, needing written answers

**Status: Sent — awaiting written response.** The owner sent these questions
(`docs/CHANNEL3-ENQUIRY-DRAFT.md`, revision 2) on 2026-12-05. No written
answers yet. Section 7 applies until they arrive.

1. **Derived data.** May we store, indefinitely, our own colour records per
   variant (`product_id` + colour option label → hex values and coverage),
   created by a person viewing the product? Is that "Customer Output"?
2. **Image analysis.** May we run deterministic, non-ML colour analysis
   (pixel sampling, no model training) on product images returned by the API,
   and store only the resulting hex values? Does §7's ML clause apply?
3. **Merchant rights.** Do the rights in §8 cover displaying retailer images
   and deriving colour data, or must we get merchant permission separately?
   Are any merchants excluded?
4. **Image delivery.** Should images be hotlinked from `cleaned_url`, or may we
   proxy and cache them (for example through Next.js image optimisation)?
   If so, for how long?
5. **"Significant portion".** Is a curated list of about 500–2,000 product ids,
   with titles and thumbnails cached for up to 1 hour, within §7?
6. **Variant links.** When product detail is called with `option_Color=…`,
   does the offer `url` land on that colourway at the retailer? If not, how do
   we send visitors to the right colour?
7. **Spend controls.** Can a hard monthly credit cap be set on the account,
   so requests fail rather than bill once it's reached?
8. **Market.** Is `country=US` plus `currency=USD` enough to restrict offers
   to US-shippable retailers?
9. **Disclosure.** Is our adjacent disclosure ("Look Palette may earn a
   commission when you buy through retailer links, at no extra cost to you")
   sufficient, and is there a required wording?
10. **Take rate.** What take rate will apply to our account at launch?

## 7. Permitted use and open permissions

Revised 2026-12-14 (owner direction, T15.4 step F). Two questions are kept
apart:

**Documented API use: permitted.** The Publisher Terms (effective 2 November
2026, §§4–5) license publishers to build applications on the API and show
its output to their end customers. Ordinary private integration testing is
part of that and needs no further written permission; each live run still
has an owner-approved budget. What the Terms and docs require: keys are
never shared or given to end customers; product ids may be cached
indefinitely, product details only briefly, prices, offers and buy links
refreshed before display (caching guide); no storing or redistributing a
significant portion of the catalogue, no model training (§7); commission
disclosure near links (§9); no published benchmark results without consent
(§7). The Terms say nothing about hotlinking images and allow showing
output to end customers (§8); image URLs are not permanent.

**Unresolved (the §6 questions): not done until answered in writing.**
- No persistent storage of provider data or derived measurements beyond ids:
  the persistent stores refuse `channel3` records. Live staging holds its
  curation set (ids, our categories and decisions) only in a temporary
  Worker secret, deleted after the test.
- No downloading, processing or storing of product images. Images are shown
  by their provider URL only.
- No public affiliate links; links stay disabled even on access-controlled
  staging.

**Spending.** Channel3 offers no account spending cap or overage switch
(pricing and billing FAQ); credits beyond the free 1,000 a month are billed
as used. The application's limits (`SHOP-ARCHITECTURE.md` §5.3) cover only
its own requests, so each live run also starts from the free credits
remaining on the dashboard.

The development key on the owner's machine (`.env.local`) is used for local
discovery and review; staging has its own key. Neither is in Vercel,
production, GitHub or CI.

## 8. Observed API behaviour (T15.2, 2026-12-14)

From a few dozen free product-detail requests and a handful of search
credits, within the free allowance, against ordinary apparel. These are
technical observations; the colour-accuracy evaluation that followed is kept
private.

| Topic | Observed |
| --- | --- |
| Colourway identity | Each colourway is **its own product id**. `variants.options[].values[].product_id` points at the sibling colourway. Product detail with `option_Color=<label>` returns that sibling's id and data, and fetching the sibling id directly returns identical colour data. |
| Unknown option label | **Silently relaxed**: HTTP 200, a different colourway in `variants.selected`, with offers. Always compare `variants.selected` (and the returned id) with what was requested. |
| Missing sibling | Some listed sibling colourways returned **404**. Treat as unavailable. |
| `colors` | `[{hex, percentage}]` from the sticker image (else the cleaned main image), ordered by pixel share. It is per colourway because each colourway is its own product. A solid garment is often split into two or three same-hue shades (light and shadow), and on-model or group photos can contribute other garments' colours. Identity checks cannot confirm that the imagery (and so the colours) shows the requested colourway, so a person confirms imagery and colour. |
| `structured_attributes.color` | Empty in every response observed. |
| Per-option `available` | Almost always `null`, even on product detail. Use **offer-level** `availability` (`InStock` / `OutOfStock`). |
| Offers | Product detail returned second-hand marketplace offers (`condition: used`) even when discovery search excluded those sites, and some colourways had *only* used offers. Filter by condition and an approved-merchant list at display time. |
| Images | `url` and `cleaned_url` were on Channel3's CDN; `cleaned_url` and `sticker_url` were sometimes absent. `shot_type` and `alt_text` were present and useful; alt text that contradicts the colour name is a cheap warning sign for reviewers. |
| Search | `filters.conditions: ["new"]`, `exclude_website_ids` (domains accepted) and `requires_sticker` worked. One credit per search. |

How the shop uses this: `SHOP-ARCHITECTURE.md` ("Curation", "Storage") and
`offers.ts`.
