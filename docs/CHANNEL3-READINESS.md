# Channel3 readiness — read-only review

Reviewed 2026-12-05 against Channel3's public documentation and Publisher
Terms. No account, API key, request or credit was used. The docs
(`docs.trychannel3.com`) and `trychannel3.com` now redirect to `channel3.ai`.
The API base is still `https://api.trychannel3.com`.

Not read: the Advertiser Terms (`channel3.ai/terms/advertisers`). The
pricing page at `trychannel3.com/pricing` returned 404, so pricing comes from
`channel3.ai/docs/pricing.md`.

Legend: ✅ explicitly stated · ⚠️ partly stated or inconsistent · ❓ not addressed.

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

## 7. Not to do until the answers are in writing

- No API key, sign-up or request.
- No storing of real product data, images or derived colours.
- No image analysis.
- No live affiliate links.
