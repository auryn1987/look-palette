# Shop Your Palette — architecture

Status: **preview-only prototype with synthetic fixtures** (2026-12-05).
Every shop route 404s in production and anywhere not explicitly allowed. Nothing here is a launch.

Related: `SHOP-COLOUR-MATCHING.md` (matching design),
`CHANNEL3-READINESS.md` (provider terms and open questions).

## 1. Product principles

- Shopping is Look Palette's primary product. It is free, US-first and
  monetised through affiliate commissions.
- **Visitors who know their season go straight in.** No quiz, account,
  email or payment.
- Shopping is **independent of assessment answers**. Shop URLs carry a season,
  a category and product or variant ids only. Assessment answers stay in the
  visitor's browser and never reach the shop or a provider.
- A product is shown **in a colourway that matches the season**, never because
  its title or another colourway does.
- Nothing is presented as real unless it is a fresh, real offer.

## 2. Routes

| Route | Purpose | Rendering |
| --- | --- | --- |
| `/shop` | "I know my season": all 12 seasons, grouped by family. Links to the assessment landing page for "Help me find my season". | Static |
| `/shop/<season>` | One reusable route for all 12 seasons: palette summary and swatches, category navigation, product grid, related seasons and all 12. | Dynamic; header renders first, grid streams in a `<Suspense>` |
| `/shop/<season>?category=<slug>` | Category view: `tops`, `knitwear`, `dresses`, `outerwear`, `bottoms`, `accessories`. Absent means all clothing. | same |
| `/shop/<season>/product/<id>?colour=<variantId>` | Product detail: selected colourway, in-palette colours, other colours with reasons, why-this-colour, offer and retailer hand-off. | Dynamic |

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
  catalogue.ts      joins products, matches and offers into cards and product views
  provider.ts       ShopProvider interface, fixture provider, getShopProvider()
  fixtures.ts       SYNTHETIC products ("Sample …", "Sample Retailer A/B/C")
  categories.ts     clothing categories
  paths.ts          URL builders (season, category, ids only)
  access.ts         isShopPreviewEnabled(): false in production
src/components/shop/  product card, garment illustration, navigation, offer panel, disclosure …
src/app/shop/         layout (gate + noindex + preview notice), index, season, product, error
```

### Provider abstraction

```ts
interface ShopProvider {
  id: "fixtures" | "channel3";
  synthetic: boolean;
  listProducts(category): Promise<Product[]>;      // curated ids, not open search
  getProduct(productId): Promise<Product | null>;
  getOffers(productId, variantIds): Promise<Offer[]>; // fresh at display time
}
```

Providers receive **only a category or a product id**, never a season,
assessment answers or visitor data (tested with a spy provider). Matching
happens on our side.

How Channel3 would map onto it: `Product.id` = Channel3 `product_id`.
`ProductVariant.options` = `{ Color: <option label> }`. `getOffers` calls
`GET /v1/products/{id}?option_Color=…&country=US&currency=USD` (free) and
checks `variants.selected`. `ColourEvidence` comes from **our** curated store,
keyed by product id and colour label, not from Channel3's product-level
`colors`.

### Card selection

Matching variants are found and sorted closest first. Offers are fetched only
for those. The card shows the first one that is in stock. If none is in stock,
the product is hidden. Cards are ordered close matches first, then by
distance, then by id.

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
| No Channel3 hosts, keys or env vars in `src/` | — | unit |
| No retailer hand-off for a colour outside the palette | product page | e2e |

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

### 5.3 Spending and quota limits

Channel3 documents no spend cap, so we enforce our own:

- A credit ledger in Convex: atomic counters per UTC day and calendar month.
- **Hard caps**: paid calls allowed only below, say, 100 credits a day and
  900 a month (inside the free 1,000), unless the owner raises them.
- **Daily request budget** for free detail calls, under Channel3's
  10,000-a-day quota (e.g. stop at 8,000), with a fallback to "Prices
  unavailable — check back soon" (no stale prices).
- Alerts (email to the owner) at 50 % and 80 %. A kill switch env var
  (`SHOP_LIVE=off`) returns the empty state everywhere.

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
3. **Extended garment reference set** per season, owner-reviewed (navy,
   rust and olive are missed today).
4. **Colour evidence workflow** for the curated catalogue (who reviews, how,
   how often).
5. **Legal**: an affiliate disclosure page and clauses in the Terms (none
   exist today), privacy policy updates for retailer hand-off, and FTC-style
   disclosure next to every product link (component ready).
6. **Live provider, spend caps, rate limits and kill switch** (§5),
   implemented and tested.
7. **Site entry points** (guides, homepage, results, header) and replacing
   the early-access wording.
8. Owner approval of matching thresholds after review on real garments.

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

## 8. Proposed next implementation milestone

**"Shop M2: curated catalogue and live-ready provider (preview only)"**, once
Channel3 has answered Q1–Q6 in writing:

- An owner-approved extended reference set per season, with matcher re-tuning
  and tests.
- A curated catalogue format with colour evidence and a review workflow;
  first 50 real product ids.
- A `server-only` Channel3 provider using free product detail only, with
  variant selection verified through `variants.selected`.
- A Convex credit and quota ledger, hard caps, a kill switch and alerts.
- Previews only, never production. Production launch is a separate approval
  after Vercel Pro and the legal changes.
