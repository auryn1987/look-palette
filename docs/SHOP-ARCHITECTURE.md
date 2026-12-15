# Shop Your Palette — architecture

Status: **preview-only prototype with synthetic fixtures** (2026-12-05;
human-curated catalogue since T15.3, 2026-12-14).
Every shop route 404s in production and anywhere not explicitly allowed. Nothing here is a launch.

Related: `SHOP-COLOUR-MATCHING.md` (matching design),
`SHOP-MATCHING-BACKLOG.md` (known weaknesses, validation rules),
`CHANNEL3-READINESS.md` (provider terms and open questions).

## 1. Product principles

- Shopping is Look Palette's primary product. It is free, US-first and
  monetised through affiliate commissions.
- **Visitors who know their season go straight in.** No quiz, account,
  email or payment.
- Shopping is **independent of assessment answers**. Shop URLs carry a season,
  a category and product or variant ids only. Assessment answers stay in the
  visitor's browser and never reach the shop or a provider.
- A product is shown **in a colourway a person approved for the season**,
  never because its title, another colourway or the matching engine says so.
  The engine suggests seasons to reviewers; it never publishes.
- Nothing is presented as real unless it is a fresh, real offer.

## 2. Routes

| Route | Purpose | Rendering |
| --- | --- | --- |
| `/shop` | "I know my season": all 12 seasons, grouped by family. Links to the assessment landing page for "Help me find my season". | Static |
| `/shop/<season>` | One reusable route for all 12 seasons: palette summary and swatches, category navigation, product grid, related seasons and all 12. | Dynamic; header renders first, grid streams in a `<Suspense>` |
| `/shop/<season>?category=<slug>` | Category view: `tops`, `knitwear`, `dresses`, `outerwear`, `bottoms`, `accessories`. Absent means all clothing. | same |
| `/shop/<season>/product/<id>?colour=<variantId>` | Product detail: the selected approved colourway, the other colourways approved for this season, its colours, the other seasons it was approved for, offer and retailer hand-off. Unapproved or unknown `colour` values fall back to the first approved colourway. A product with no approved, available colourway for the season is a 404. | Dynamic |

Invalid seasons, categories and product ids return a **real 404**. Validation
runs before streaming starts. A route-level `loading.tsx` was removed because
it made bad URLs return 200.

Preview-only review aids: `?state=empty` and `?state=error` show those
states. They exist only for the fixture provider.

### Navigation into the shop (later, with approval)

Today nothing links to `/shop`. At launch:

- **Palette guides** get a "Shop <Season>" call to action.
- The **homepage** gets two entry points: "I know my season" → `/shop`, and
  "Help me find my season" → the assessment landing page.
- **Assessment results** link to `/shop/<season>`, a plain link carrying the
  season only. Because the quiz runs in a tracker-free document, the link must
  be a full page load (`<a>`), like the existing guide links.
- The **header** gets a "Shop" item.

## 3. Code map

```
src/lib/shop/
  types.ts          Product · ProductVariant · ColourEvidence · VariantMatch · Offer
  colour-match.ts   deterministic garment matching (no assessment imports)
  curation.ts       human decisions: approval rules, stale-evidence check, engine suggestions (advisory)
  store/types.ts    CatalogueStore · CurationStore interfaces, retention policy, owned-field checks
  store/memory.ts   in-memory adapter with JSON snapshots (tests, synthetic data, curation tool)
  fixture-store.ts / .json   SYNTHETIC catalogue + decisions snapshot, read-only in the app
  offers.ts         offer policy: exact colourway, in stock, new, approved merchant
  catalogue.ts      joins products, curation decisions and offers into cards and product views
  provider.ts       ShopProvider interface, fixture provider, getShopProvider()
  fixtures.ts       SYNTHETIC products ("Sample …", "Sample Retailer A/B/C")
  categories.ts     clothing categories
  paths.ts          URL builders (season, category, ids only)
  access.ts         isShopPreviewEnabled(): false in production
src/components/shop/  product card, garment illustration, navigation, offer panel, disclosure …
src/app/shop/         layout (gate + noindex + preview notice), index, season, product, error
scripts/shop-curation/  local curation tool (npm run shop:curate)
```

### Provider abstraction

```ts
interface ShopProvider {
  id: "fixtures" | "channel3";
  synthetic: boolean;
  getProduct(productId, variantIds?): Promise<Product | null>; // only the colourways a page needs
  getOffers(productId, variantIds): Promise<Offer[]>; // fresh at display time
}
```

Which products appear comes from **our catalogue store**, never provider
search at page load. Providers receive **only product and colourway ids**, never a season,
assessment answers or visitor data (tested with a spy provider). Matching
happens on our side.

**Season pages ask the provider for as little as possible**
(`catalogue.ts`). Eligibility comes from our records first: active curated
colourways with a decision approving them for that season. Those products
are paginated (`SEASON_PAGE_SIZE` 24, at most 48 a page), and only that
page's approved colourways are requested. The live checks then still apply
(stale colour evidence, offer policy). Page links in the UI come with step
G; no preview season has more than one page.

**Channel3 provider** (`channel3.ts`, T15.4 step C, synthetic responses
only, **not activated**: nothing imports it or reads a key). Each colourway
is its own Channel3 product (confirmed by T15.2), so `ProductVariant.id` is
that colourway's `product_id`, and `Product.id` is one of the sibling ids
that groups them. One free product-detail request per colourway gives the
title, `colors`, sibling list and offers; the provider reuses it for the
product and its offers within one page request.

- Requests only colourways in our catalogue as active `channel3` records of
  that product (none can be stored until retention is permitted).
- Uses a response only if the returned id, the single selected colour and
  its option entry agree and the colourway belongs to the product group
  (Channel3 silently substitutes colourways). 404, errors, timeouts and bad
  JSON hide that colourway only.
- `colors` become `ColourEvidence` with source `provider`; a person confirms
  imagery and colour before approval. Offer availability comes from each
  offer (the per-option flag is usually empty); condition, price, merchant
  domain and Channel3 buy link are parsed for `offers.ts`, which still
  refuses unapproved merchants (all real ones today).
- Every request is reserved through `UsageGuard` (`usage.ts`; in-memory for
  now, persistent in step D), with bounded concurrency, a 3-second timeout,
  `Retry-After` pauses and at most 8 colourways a product. Requests carry
  the product id, country and currency only; never `x-user-id`.

**Fresh offers** (`offers.ts`, T15.4 step E). An offer is shown only if it is
for exactly that colourway, new, explicitly in stock, from an approved
merchant, with a positive USD price, and (for live offers) was fetched in
the current request (at most `OFFER_MAX_AGE_MS`, 60 seconds, old) with an
HTTPS buy link from the provider. Offer pages are `force-dynamic` and the
provider is created per request, so prices, stock and buy links are never
cached; no other cache is added, since Channel3 requires a refresh before
display. Anything else (sold out, used, unapproved, substituted, 404,
provider failure, 429, usage refused) hides that colourway, and a product
with no publishable colourway is left out.

**Display names** (`display.ts`, T15.4 step G). Visitors see the retailer's
own name ("Cole Haan", not `colehaan.com`) and the retailer's color label in
natural capitalization ("INSIGNIA BLUE" → "Insignia Blue"; mixed-case labels
are kept). Both are display only: `merchantId`, `merchantColourName` and the
option selection stay exactly as the provider sent them, since they identify
the colourway. A merchant needs a listed name before it can be approved.
The shop shows no generated description of a garment's measured colors:
measurements are a curation aid, and names like "light gray with a hint of
yellow" read as technical and are sometimes wrong. The product page says
why a color was picked instead.

**Entry points and pages** (T15.4 step G). Where the shop is enabled,
the header has a "Shop" item, each palette guide ends with a "Shop
{season}" panel, and each assessment result has a quiet "Shop {season}
colors" link (`shop-links.tsx`). The layout and pages decide with
`isShopPreviewEnabled()` on the server and pass a boolean to components
that default to off, so production renders none of them
(`tests/public-content.test.ts`, smoke "no page links to the shop"). Shop
URLs still carry only the season. Season pages are paginated
(`?page=2`, 24 products a page, 1–999 written plainly, anything else 404s;
a page past the last shows the last). Each page fetches offers only for
its own products.

### Card selection

Colourways approved for the season are found from the curation ledger. Offers
are fetched only for those. The card shows the first approved colourway with a
publishable offer (`offers.ts`); if none has one, the product is hidden.
Cards are ordered by title, then id.

### Curation (T15.3)

The engine is accurate enough to suggest, not to decide (T15.2), so every
customer-facing colourway needs a human decision (`curation.ts`):

| Rule | Why |
| --- | --- |
| Approval needs at least one season, confirmed imagery and confirmed colour evidence | The reviewer, not the engine, vouches for the colourway |
| Rejection needs a reason (wrong imagery, colour mismatch, print, ambiguous, not suitable, other) | Keeps the review queue honest and auditable |
| A colourway known only by name can't be approved | There's no colour to confirm |
| A decision stores a fingerprint of the colour evidence; if the evidence changes, the colourway drops out until re-reviewed | A provider may change images or colours |
| Unreviewed, rejected, invalid and stale decisions all count as "not approved" | Fail closed |
| The decision records whether engine suggestions were viewed first | Lets us audit how independent reviews are |

**Curation tool:** `npm run shop:curate -- --reviewer=<name>` serves a local
page (127.0.0.1 only, strict CSP, no external requests). It lists colourways
by review state, shows the colour evidence, the offer status and a palette
strip per season, and hides engine suggestions until asked. Approve, reject
and clear go through the curation store (same rules as the shop, with an
append-only history) and save the snapshot `src/lib/shop/fixture-store.json`. It reuses the approach of the private T15.2 review tool rather
than adding an admin system.

**Synthetic only, for now.** The repository holds only synthetic decisions.
Decisions about real products need written Channel3 retention permission and
a private store (not git). The tool refuses anything that isn't a fixture.

### Storage (T15.4 steps A and B)

`CatalogueStore` holds the colourways we curate (provider, product and
colourway ids, our category, active or retired). `CurationStore` holds the
current decisions plus an append-only history (decided, cleared, retired).
Both are provider-independent:

- **Only owned data is stored.** Exact field sets are enforced, so titles,
  images, colours, offers and prices can't be saved; they come from the
  provider at request time. A decision's colour-evidence fingerprint is a
  hash, not the measurements.
- **Retention policy.** Records from a provider are refused unless the policy
  lists it. Today only `fixtures` is storable; `channel3` needs written
  permission first.
- **Shared rules.** `convex/shopModel.ts` holds the field, retention and
  review rules; the website's stores and Convex apply the same functions to
  writes, current decisions, history and imported snapshots.
- **Adapters.** `memory.ts` (with JSON snapshots) serves tests, the bundled
  synthetic catalogue (read-only: Workers have no filesystem) and the curation
  tool. `convex.ts` (step B) persists to Convex (`convex/shop.ts`: tables
  `shopColourways`, `shopDecisions`, `shopCurationEvents`, separate from the
  form and newsletter tables). Both pass the same contract
  (`tests/shop-store-contract.ts`).
- **Convex access.** Every shop function requires `CONVEX_SERVER_SECRET` from
  the start (no rollout switch), so only server code can read or write the
  catalogue. Convex alone decides which providers are storable
  (`STORABLE_PROVIDERS`, `fixtures` only; changing it is a code change with
  owner approval). `importSnapshot` loads a snapshot into an empty deployment
  with the same rules, all or nothing; `exportSnapshot` returns one.
- **Not yet wired in.** The shop preview still reads the bundled synthetic
  store. Nothing is deployed to any Convex deployment without approval.

## 4. Preview safety (implemented)

| Control | Where | Test |
| --- | --- | --- |
| Allow-list guard, failing closed: on Vercel only `VERCEL=1` + `VERCEL_ENV=preview`; off Vercel only with the explicit `LOOK_PALETTE_SHOP_PREVIEW=1` (ignored on Vercel). Every shop layout and page calls `notFound()` otherwise. | `access.ts`, each `page.tsx` / `layout.tsx` | unit tests (production, preview, local, missing/invalid values; source check); smoke (default expects 404); local production and no-opt-in builds verified |
| `noindex, nofollow` meta tag | `src/app/shop/layout.tsx` | unit + e2e + smoke |
| `X-Robots-Tag: noindex, nofollow` header | `next.config.ts` | unit + e2e + smoke |
| Not in the sitemap; no links from the site | `sitemap.ts` unchanged | unit + smoke |
| Preview notice on every shop page | `ShopPreviewNotice` | e2e |
| Fixtures are "Sample …", offers say "Sample", `destination` is always `null`, retailer button disabled | `fixtures.ts`, `provider.ts`, `OfferPanel` | unit + e2e |
| No links leave the site; no external requests | — | e2e (guard) |
| Channel3 hosts and key handling only in `channel3.ts`, which nothing imports and which reads no environment variable | — | unit |
| Only human-approved colourways are customer-facing; the engine is not imported by shop pages or components | `catalogue.ts`, `curation.ts` | unit (incl. engine-recommended but unreviewed colourways stay hidden; source check) + e2e |
| Offers only for exactly that colourway, in stock, new, approved merchant | `offers.ts` | unit (synthetic used, unapproved-merchant and unknown-stock edge cases) |

## 5. Live integration design (proposal; not implemented)

### 5.1 Credentials

- `CHANNEL3_API_KEY` lives only in Vercel **Production** env (a separate key
  for Preview, if any), and is read in a `server-only` module
  (`src/lib/shop/channel3.server.ts`). It is never in `NEXT_PUBLIC_*`, and
  never reaches client components or logs.
- Requests come only from server components or route handlers. The browser
  never calls Channel3.

### 5.2 Curated product ids, not open search

- Visitors never trigger a paid search. A curator uses search offline (an
  internal script, a few hundred credits a month) to find candidates, records
  `{ product_id, colour label, category, colour evidence, reviewedAt }` in a
  reviewed catalogue (repo JSON or a Convex table), and only those ids are shown.
- Display uses **product detail (free)** for fresh price, stock and links.

### 5.2a Live staging (T15.4 step F)

Access-controlled validation with real Channel3 data on the staging Worker.
Never production, never public.

- **Access.** `worker/shop-access.ts`: `/shop` answers 404 on staging unless
  the visitor holds the access cookie, set by
  `/_shop-access?key=<SHOP_ACCESS_TOKEN>` (8 hours, HttpOnly, scoped to
  `/shop`; it holds a hash of the token). Without the secret, always 404.
  Smoke tests keep seeing 404.
- **Build.** The `Cloudflare staging` workflow builds the shop in only on a
  manual run with `shop_preview` ticked; pushes to `main` never do.
- **Live mode** (`src/lib/shop/sources.ts`) needs all of: a Cloudflare
  preview build with the shop, `SHOP_LIVE_PROVIDER=channel3`,
  `CHANNEL3_API_KEY` (staging's own key), the Convex URL and server secret
  (usage limits and kill switch on dev Convex), and `SHOP_LIVE_CATALOGUE`.
  Missing or invalid: no products, never samples. Otherwise the shop uses
  fixtures.
- **`SHOP_LIVE_CATALOGUE`** is the temporary curation set in compact form
  (`live-catalogue.ts`, version 2: one array per reviewed colourway, since a
  Worker secret is limited to about 5 kB): ids, our categories, people's
  decisions and the merchant domains approved for the test. It is loaded
  into read-only memory stores per request; the persistent stores still
  refuse provider records. Deleted after the test.
- **Review.** `scripts/shop-curation/server.mjs --live` fetches candidate
  colourways once through the provider (every request reserved against the
  limits), shows provider images by URL, records decisions in memory only
  and exports the set (`GET /api/export`) straight into the Worker secret.
  Candidates come from `scripts/channel3-discover.mjs` (one credit a run,
  only with free credits remaining). Neither writes provider data to disk.
- **Images** are the provider's URL in a plain `<img>` (`VariantImage`,
  no-referrer, lazy): never downloaded, resized or stored.
- **Retailer links** stay disabled: `OfferPanel` links only with
  `linksEnabled`, which no page sets before launch (tested).

### 5.3 Spending and quota limits (implemented, T15.4 step D)

Channel3 documents no spend cap, so we enforce our own in Convex
(`convex/providerUsage.ts`, not yet deployed):

- **Reserve before every outbound request**, retries included; a refusal
  means no request and the colourway shows no offer. Mutations are
  serialisable, so concurrent Worker instances can't exceed a limit.
- **Kill switch:** `SHOP_PROVIDER_ENABLED=true` on the Convex deployment
  allows reservations; unset (the default) or any other value refuses all.
- **Limits** (owner-approved pilot, T15.0): 8,000 requests per UTC day, 200
  search credits per UTC month, 5 requests a second, 2 concurrent detail
  requests (`channel3.ts`). `SHOP_DAILY_REQUEST_LIMIT` and
  `SHOP_MONTHLY_CREDIT_LIMIT` override the first two but can never exceed
  Channel3's 10,000-a-day quota or 1,000 free monthly credits; an invalid
  value refuses everything.
- **What these counters can and can't promise.** They count only requests
  made by Look Palette's own code through this guard. They keep *our
  application's* use inside the free allowance, but they can't see other
  use of the same Channel3 account (the owner's private tests, the
  dashboard, another key or environment), so they **do not guarantee zero
  paid overage for the account**. Account-wide protection (a spend cap or
  billing limit at Channel3, or confirmation that the account can't be
  charged, plus a separate key per environment) must be confirmed before
  commercial activation (§6).
- **Paid search** is reserved only with free credits remaining on the
  account (checked by the operator) and is never triggered by a page view:
  the website's guard refuses it without asking Convex.
- **429:** `Retry-After` pauses every instance (at most an hour).
- **Fails closed:** if Convex can't be reached, nothing is requested.
- Records hold the provider, period and counts only. `providerUsage:status`
  shows today's and this month's use against the limits; alerts are part of
  monitoring in step G.

### 5.4 Caching (within the terms, pending written answers)

| Data | Cache |
| --- | --- |
| Product ids, category slugs, our colour evidence | Indefinitely (ids are explicitly allowed; evidence pending Q1) |
| Titles, brand and image URLs | ≤ 1 hour, per product (pending Q5) |
| Price, stock and buy URL | **Not cached beyond the request.** Short request coalescing (≤ 60 s) only if Channel3 confirms it is acceptable. |
| Images | Hotlink `cleaned_url` with `next/image` `unoptimized`, until Q4 is answered |

### 5.5 Rate limiting and abuse protection

- Vercel Firewall rate limit on `/shop/*` per IP, plus bot protection and
  challenge mode on bursts (Pro features; see 5.8).
- Server-side coalescing: one in-flight detail request per product id.
- Shop pages are noindex until launch. At launch, product detail pages stay
  noindex and only season and category pages are indexable.

### 5.6 Anti-scraping

- No public JSON API. Pages render on the server, and no endpoint returns
  bulk product data.
- Pagination is capped (e.g. 48 products per category).
- Buy links are fetched fresh and expire quickly, so scraped links go stale.
- Firewall rules for known scrapers and high request rates. `robots.txt`
  disallows `/shop/*/product/` at launch.

### 5.7 Privacy

- No quiz answers, scores or visitor identifiers go to Channel3. We don't
  send `x-user-id`.
- Retailer links open in a new tab with `rel="sponsored noopener"`.
- Shop pages load no analytics while analytics are suspended. Afterwards,
  they load them only with consent.
- The privacy policy needs a clause on retailer hand-off and affiliate
  tracking by Channel3 and merchants.

### 5.8 Prerequisite: Vercel Pro

Look Palette runs on **Vercel Hobby, which is for non-commercial use only**.
An affiliate shop is commercial, so **upgrading to Vercel Pro is a
prerequisite before any commercial affiliate launch**, including a soft
launch. Pro also brings the Firewall rate-limiting and spend-management
controls used above. Not done today: it needs the owner's decision and
billing.

## 6. Commercial launch blockers

1. **Written answers from Channel3** to the questions in
   `CHANNEL3-READINESS.md` §6, especially derived data, image analysis,
   merchant rights, images and variant links.
2. **Vercel Pro** (commercial use).
3. **Curated catalogue of real products**: written retention permission
   from Channel3, then a private decision store and the first reviewed
   colourways (the workflow exists for synthetic data, T15.3).
4. **Merchant approval list** for real retailers (`offers.ts`).
5. **Legal**: an affiliate disclosure page and clauses in the Terms (none
   exist today), privacy policy updates for retailer hand-off, and FTC-style
   disclosure next to every product link (component ready).
6. **Live provider, rate limits and kill switch** (§5): implemented and
   tested with synthetic responses (T15.4 c–e); private staging validation
   (step f) still to do.
7. **Site entry points** (guides, homepage, results, header) and replacing
   the early-access wording.
8. **Account-wide spending protection** at Channel3 confirmed (spend cap or
   billing limit, or written confirmation the account can't be charged), in
   addition to the application's own usage limits (done, T15.4 step D), which
   don't see other use of the account (§5.3).

## 7. Remaining v1.0 website work — read-only audit

| Area | Current state (verified in code, 2026-12-05) | Note |
| --- | --- | --- |
| Homepage and navigation | Header: Color Analysis, Palettes, Color Picker + "Get Early Access". No shop entry. The homepage has no page-specific metadata. | Needs the two entry paths and a "Shop" item at launch. |
| Blog / MDX | `src/app/blog/[slug]` and `blog/tag/[tag]` are **empty folders**. No MDX setup, no posts (one image in `public/blog`). | A content system is needed for SEO and audience growth. |
| Newsletter | `POST /api/subscribe` → Convex `waitlist` (single opt-in, 187 records). No provider, no confirmation email, no unsubscribe flow. | Needs a provider with **double opt-in**, unsubscribe and a privacy clause. |
| SEO and metadata | Sitemap exists (fixed `lastModified` 2026-08-28). **No `robots.ts`**, no Open Graph or Twitter images, no structured data. | Add `robots.ts`, OG images per season, and a live `lastModified`. |
| Legal and affiliate disclosures | Privacy and Terms use hey@lookpalette.com. **No affiliate or commission wording anywhere** outside the shop prototype. | Launch blocker (§6.5). |
| Early-access wording | About 10 files mention early access, waitlist or "upcoming" (header, footer, marketing hero, tools, FAQ, assessment landing page, subscribe API). | Rewrite for public launch: "Get Early Access" → "Shop your palette" / newsletter. |

### Proposed sequence

1. **Shop foundation review** (this PR, preview only).
2. **Channel3 written clarification + Vercel Pro decision** (owner; can run in parallel).
3. **Extended reference set + curated catalogue v0** (≈ 100 products × 12 seasons, real ids, owner-reviewed colours). No public exposure.
4. **Live provider behind the flag**: server-only client, spend and quota caps, kill switch, fresh offers, preview first.
5. **Legal**: affiliate disclosure, Terms and privacy clauses.
6. **Entry points and wording**: header "Shop", homepage paths, guide and results links, early-access copy replaced.
7. **SEO**: `robots.ts`, metadata, OG images, sitemap entries for season and category pages.
8. **Newsletter provider with double opt-in** (audience acquisition), then **Blog/MDX**.
9. Consent-gated analytics restoration (separate approval), so shop performance can be measured.

## 8. Next steps after T15.3

1. Owner review of the T15.3 checkpoint (preview only).
2. Channel3's written answers on retention, then a private decision store and
   a first set of real colourways reviewed with the curation tool.
3. A `server-only` Channel3 provider using free product detail for approved
   colourway ids only, with the offer policy above, plus persistent usage
   caps and a kill switch.
4. Matcher improvements from `SHOP-MATCHING-BACKLOG.md`, validated on a
   holdout set, to make suggestions more useful to reviewers.
5. Previews only. Production is a separate approval after the legal changes.
