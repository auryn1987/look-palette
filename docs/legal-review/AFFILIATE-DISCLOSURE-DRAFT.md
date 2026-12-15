# DRAFT — Affiliate Disclosure (future; not for publication now)

> **Status:** draft 1, 2026-12-11; revision 5, 2026-12-15 (T15.4 step G): "How we choose" written from the implemented shop, claims re-checked (§3), page path proposed as `/how-we-earn-money`. Remaining markers are `[[LAUNCH]]` decisions. **Do not publish until affiliate links
> or commercial product recommendations exist on lookpalette.com.** Today
> there are none, so publishing this would describe something that does
> not happen (and the existing disclosure appended to the Terms should be
> removed when the Terms are replaced; `EXISTING-LEGAL-ISSUES.md` A1–A5).
> Referenced as AD-1, AD-2, … in `LEGAL-CLAIM-TRACEABILITY.md`.

## 1. Proposed page or section: "How Look Palette earns money"

> **How Look Palette earns money**
>
> Look Palette is free to use. To pay for it, we earn commissions from some
> retailers.
>
> **Affiliate links.** Some links to products and retailers on Look Palette
> are affiliate links. If you click one and then buy something, the
> retailer (or a network working for them, such as [[LAUNCH: Channel3 /
> named affiliate networks]]) may pay us a commission. We label these
> links [[LAUNCH: e.g. "Affiliate link" or "We may earn a commission"]].
>
> **What it costs you.** [[LAUNCH: confirm before publishing; see §3.]] You pay
> the price the retailer charges. We do not add anything to it.
>
> **You buy from the retailer, not from us.** Look Palette does not sell
> products, take payments, ship orders or handle returns, refunds or
> warranties. The retailer sets its own prices, availability, delivery and
> return terms, and its own privacy policy applies on its website. Prices
> and availability can change after we show them; the retailer's website
> is always the final word.
>
> **How we choose what to show.** Every retailer in our shop is one we
> have approved and that is available through our shopping partner, so any
> of them may pay us a commission. We pick which colorways to show for each
> palette by comparing them with the palette's colors, using automated color
> measurement and AI-assisted review. How much a retailer pays doesn't
> affect which colorways we pick or the order products appear in. No one
> pays us to feature a product.
>
> [[LAUNCH: keep the AI-assisted wording in line with how curation is
> actually done at launch, e.g. add "checked by a person" only if every
> published pick is.]]
>
> **Questions.** Email hey@lookpalette.com.

## 2. Short disclosures near commercial content

The FTC expects the disclosure where people will see it **before**
clicking, close to the recommendation, not only in a footer or a legal
page (`REGULATORY-RESEARCH.md` U2). The ACCC takes the same approach to
undisclosed commercial relationships (A8).

| Placement | Proposed wording | Notes |
|---|---|---|
| Top of every shopping results page or product grid, above the first product | "We may earn a commission when you buy through links on this page. [How we earn money]" | Visible without scrolling on mobile |
| On or next to each "Shop at [Retailer]" button | "Affiliate link" (small label adjacent to the button) or the button text "Shop at [Retailer] · affiliate link" | One per link; accessible name should include it |
| Editorial shopping guides and seasonal capsules | First paragraph: "This guide contains affiliate links. If you buy through them we may earn a commission." | Before the first link, not at the end |
| Newsletter issues with product links (if ever) | Near the first product link, plus the footer | Also needs Spam Act / CAN-SPAM elements |
| Social posts with affiliate links | "#ad" or "Affiliate link" in the visible text, before "more" | Platform rules also apply |
| Footer of every page | Link "How we earn money" | Supplementary only |

## 3. Claims not to make until verified

| Claim | Why it needs evidence | Current status |
|---|---|---|
| "At no extra cost to you" | True only if no retailer or network adds a cost or changes the price for affiliate traffic; generally true for standard programs, but must be confirmed per program | **Unverified** (the preview shop component says it: `src/components/shop/affiliate-disclosure.tsx`) |
| "It never affects which colors we show" / "Commissions do not affect our recommendations" | Must hold for the matcher, for any manual curation, ordering and featured placements | **Verified for the implemented shop (2026-12-15)** for colour picks and order: decisions record seasons only; order is product id then title; commission is not recorded (`SHOP-MERCHANT-POLICY.md`). **Not true of which retailers appear**: only approved retailers available through Channel3, all of which may pay commission. Say so, as §1 now does. Re-verify at launch |
| "We only recommend products we love" / "independently tested" | Implies personal testing | Not a practice |
| Named partners | Must reflect signed agreements | Channel3: Publisher Terms permit API testing; production agreement and written answers pending; Impact.com: unknown |
| Compensation types beyond commissions (free products, paid placements) | Only if they exist; each needs its own disclosure | None |

## 4. Interaction with other documents

- **Account holder.** Affiliate and network accounts opened before any
  incorporation would be in the sole trader's name (trading as VIA
  VENTURES), with personal tax forms (for example a US W-8BEN). Plan their
  transfer with `FUTURE-INCORPORATION-CHECKLIST.md` §7. The disclosure text
  itself says "Look Palette" and "we", and needs no change on
  incorporation.

- **Terms of Use** TOU-8 already says purchases on other websites are
  between the visitor and the retailer. At launch, add a short "Shopping
  features" section referring to this disclosure.
- **Privacy Policy** must say, before launch, what happens when a visitor
  clicks an affiliate link (the retailer and network may set their own
  cookies or identifiers on their sites; any click identifiers Look Palette
  adds to links; any click logging Look Palette does). See the checklist.
- **Channel3 Publisher Terms** (effective 2026-11-02) §9 require a clear
  and conspicuous disclosure near links, and §5 may require binding end
  users to terms protecting Channel3's IP (`docs/CHANNEL3-READINESS.md`).
  Check the final agreement before launch.
