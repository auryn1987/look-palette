# Shop merchant policy

Status: draft for owner approval (T15.4 step G, 2026-12-15). No real
merchant is approved for production. The approved list in code
(`approvedMerchantIds`, `src/lib/shop/offers.ts`) holds only the synthetic
sample retailers; live staging uses a temporary list kept in the staging
secret and deleted after each test.

## What an approved merchant means

An offer is shown only if its merchant is on the approved list
(`offers.ts`, "Fresh offers" in `SHOP-ARCHITECTURE.md`). Approval is per
merchant, by the owner, recorded in a PR that adds the merchant id (its
domain) to `approvedMerchantIds` and its display name to
`src/lib/shop/display.ts`. A merchant without a listed name can't be
approved (`tests/shop-display.test.ts`).

## Approval criteria

All must hold, checked by a person and noted in the PR:

1. **New goods from the brand or an authorised retailer.** No marketplaces,
   resale, rental or second-hand platforms (the offer policy already drops
   `used` and `unknown` conditions; this keeps whole platforms out).
2. **Sells to US customers in USD**, the shop's only market and currency.
3. **Reachable through Channel3** with an affiliate programme that permits
   Look Palette's use (publisher terms, any network terms), and HTTPS buy
   links on Channel3's buy domain.
4. **Clear policies** on the retailer's own site: shipping, returns,
   privacy, contact.
5. **Accurate colourways.** Product pages show the colourway named and
   photographed consistently. A retailer whose photos or colour labels
   were wrong during curation is held back until checked again.
6. **No reputational or legal concerns** known to the owner (counterfeit
   reports, regulator action, conflicts with Look Palette's audience).

## What approval never depends on

- **Commission rate.** It isn't recorded or used as an input: colourways
  are picked for seasonal suitability, and order is by product id across
  pages and title within a page. Every retailer shown may pay Look Palette
  a commission through Channel3, and the disclosure says so without
  claiming more (`legal-review/AFFILIATE-DISCLOSURE-DRAFT.md`).
- **Payment for placement.** There is none. If that ever changes it needs
  its own approval and disclosure.

## Review and removal

- **Before launch:** the candidate list below is reviewed against the
  criteria.
- **Monthly while live:** the owner reviews approved merchants alongside
  the privacy review; anything that no longer meets the criteria is removed
  in a PR.
- **Immediately** on a reported problem (wrong goods, misleading prices,
  a retailer leaving the programme): remove the merchant. Its offers then
  stop appearing on the next request, because offers are never cached.

## Candidates

The permanent list is decided during initial catalogue creation (owner
decision 2026-12-15), as each merchant's products are discovered and
assessed. Merchants that appeared in the T15.4f private staging test
(approved for that test only, not for production):

| Merchant id | Display name | Notes |
| --- | --- | --- |
| `colehaan.com` | Cole Haan | Brand store |
| `us.gobicashmere.com` | Gobi Cashmere | Brand store |
| `vince.com` | Vince | Brand store |
