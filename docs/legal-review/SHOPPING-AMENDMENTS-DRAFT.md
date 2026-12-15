# DRAFT — Terms and Privacy Policy amendments for shopping

> **Status:** draft 2, 2026-12-15 (T15.4 step G; owner decisions applied). Not for publication.
> Publish only together with a separately approved shopping launch, and
> only after the open items in §4 are resolved. Written by an AI coding
> agent from the implemented code; not legal advice and not professionally
> reviewed. The published pages render `content/legal/terms-of-use.md` and
> `content/legal/privacy-policy.md`; section numbers below refer to them.
> Standing rule: the Privacy Policy changes **before** the behaviour does
> (`COMMERCIAL-LAUNCH-LEGAL-CHECKLIST.md`).

## 1. Terms of Use

### 1.1 Replace the last paragraph of §2 "What Look Palette is"

> We do not sell products. Our shop helps you find clothing in your
> palette's colors from other retailers (section 2A).

### 1.2 New §2A "Shopping features"

> **Shopping features**
>
> Our shop shows clothing from other retailers in colorways we have picked
> for each seasonal palette.
>
> - **You buy from the retailer, not from us.** We don't sell products,
>   take payments, or handle orders, delivery, returns, refunds or
>   warranties. The retailer's own terms and privacy policy apply on its
>   website.
> - **Prices and availability come from retailers** through our shopping
>   partner, are checked when the page loads, and can change before you
>   buy. The retailer's website is always the final word.
> - **Our color picks are guidance.** We recommend colorways from
>   participating retailers based on how well their colors suit each
>   palette, using automated color measurement and AI-assisted review. Colors look different on different screens and in different
>   light (section 4), and a pick is a suggestion, not a promise that a
>   garment will suit you.
> - **Product names, photos and descriptions belong to the retailers** and
>   their licensors. [[LAUNCH: add any end-user terms Channel3's final
>   agreement requires (Publisher Terms §5).]]
> - **We may earn a commission** when you buy through a retailer link. See
>   [How Look Palette earns money](/how-we-earn-money).

### 1.3 §8 "Links to other websites"

Replace "In the future it may also link to retailers." with "It also links
to retailers from our shop (section 2A)."

## 2. Privacy Policy

### 2.1 New §4.4 "Shop"

> **4.4 Shop**
>
> Browsing the shop doesn't require an account, and we don't collect
> anything about you to show it. Shop addresses contain only the season,
> category, product and colorway you're looking at, never your
> self-assessment answers or result.
>
> - **Product information.** To show current prices and availability, our
>   server asks our shopping partner, Channel3 [[LAUNCH: legal name,
>   location]], for the products on the page. Those requests contain only
>   product identifiers, the country (US) and the currency, and nothing
>   about you.
> - **Product photos** load directly from Channel3's image servers. As with
>   any image on the web, your browser sends Channel3 your IP address and
>   browser details to fetch them. We tell your browser not to send the
>   address of the page you are on.
> - **Retailer links.** When you select "View at [retailer]", you go through
>   Channel3's link service to the retailer's website. Channel3, the
>   retailer and any affiliate network may record that visit and set their
>   own cookies to attribute a purchase. Their privacy policies apply. We
>   don't record which links you select.

### 2.2 §7 "Service providers"

Add Channel3 as a provider: what it receives (product requests from our
server; image requests and link visits from visitors' browsers) and its
location. [[LAUNCH: from the final Channel3 agreement.]]

### 2.3 §2 "The short version" and §13 "Links to other websites"

- §2: add one line: "The shop loads product photos from our shopping
  partner, and retailer links go through it to the retailer (section 4.4)."
- §13: mention retailer links and point to 4.4.

## 3. Verified against the code (2026-12-15)

| Claim | Evidence |
| --- | --- |
| Shop URLs carry only season, category, product, colourway, page | `src/lib/shop/paths.ts`; `tests/shop-catalogue.test.ts` |
| Server requests send product id, country, currency only; no visitor id | `src/lib/shop/channel3.ts` (no `x-user-id`); `tests/shop-channel3.test.ts` |
| Photos hotlinked from Channel3 with no referrer | `src/components/shop/variant-image.tsx` (`referrerPolicy="no-referrer"`) |
| Buy links only on Channel3's buy domain, opened with `rel="sponsored noopener"` | `channel3.ts` (`BUY_LINK_HOSTS`), `offer-panel.tsx` |
| No click logging | `offer-panel.tsx` is a plain link; no handler or redirect of ours |
| No analytics on shop pages | Analytics suspended site-wide |
| Order by product id across pages and title within a page; commission is not recorded or used | `src/lib/shop/catalogue.ts` (`eligibleByProduct`, `listSeasonPage`); `docs/SHOP-MERCHANT-POLICY.md` |

Re-verify every row against the release that launches the shop.

## 4. Open before publication

1. Channel3's final agreement: legal name, location, end-user terms
   (§5), disclosure wording (§9).
2. Image permissions: provider-hosted images are acceptable to the owner in
   principle (2026-12-15), subject to Channel3's and retailers' permissions
   (`CHANNEL3-READINESS.md` §6) and the disclosure in §2.1 above.
3. The "How we earn money" page published at `/how-we-earn-money` (the
   affiliate disclosure draft, revision 6), with separate approval.

Resolved 2026-12-15 (owner): "at no extra cost to you" removed; no absolute
claim that commissions never influence selection; LOOK PALETTE and VIA
VENTURES are registered business names under the owner's sole-trader ABN.
