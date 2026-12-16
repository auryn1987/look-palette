# T15 Seasonal shopping: completion report

Date: 2026-12-15; **closed 2026-12-16**. Scope: T15.0–T15.4 (seasonal
shopping with Channel3).
Production shopping is **off**: `/shop` returns 404 on lookpalette.com, and
no page links to it. Product names, curation results and the T15.2 accuracy
figures are kept private (`look-palette-private/`), because this repository
is public.

## 1. Completed technical implementation

All merged to `main`; preview and staging only.

| Area | What exists | PRs |
| --- | --- | --- |
| Shop experience | Season, category and product pages; exact-colourway cards; "+N more colors"; related seasons; empty and error states; affiliate disclosure next to offers; disabled retailer button until launch | #40, #52 |
| Curation | Human approval gate per colourway and season (automation suggests, people or AI-assisted reviewers decide); curation tool with history; categories | #40, #41 |
| Storage | Provider-independent catalogue and curation stores (file, memory, Convex); each field classed as ours (ids, decisions) or provider-derived (never persisted) | #41, #44 |
| Provider | Server-only Channel3 client: free product detail for approved colourway ids only; exact colourway identity check; no visitor identifiers; timeouts, concurrency and `Retry-After` handling; Workers-compatible transport | #45, #51 |
| Usage protection | Persistent daily request and monthly credit limits in Convex, reserved before every request, failing closed; kill switch; search never triggered by page views | #46 |
| Fresh offers | Offers fetched per request, never cached; exact colourway, new condition, in stock, approved merchant, USD price, HTTPS buy link on Channel3's domain | #47 |
| Live staging mode | Access-controlled (secret link, 8-hour HttpOnly cookie scoped to `/shop`); temporary curation set in a Worker secret; images hotlinked with no referrer | #48–#50 |
| Commercial readiness | Retailer display names; natural colour-label capitalization; no generated colour descriptions; header, guide and result entry points (preview only); pagination; merchant policy; operations runbook; draft Terms, Privacy and disclosure text | #52–#54 |

Safety nets in CI: preview-only gates on every shop route and entry point;
production smoke checks (`/shop` 404, no shop links, sitemap and robots);
no external links or requests from preview shop pages; axe and overflow
checks on phone and desktop.

## 2. Live integration validation (T15.4f, private staging)

Approved allowance: staging only, separate API key, at most 10 search
credits and 100 detail requests, 10–15 colourways.

- **Used:** 3 search credits and 84 detail requests (5 of them were
  attempts that failed before the Workers transport fix, #51).
- **Curated:** 14 real colourways from 3 products, assessed by AI-assisted
  editorial review: 12 approved, 2 rejected.
- **Verified end to end:** access control; exact colourways only (rejected
  ones never shown; approved ones without an offer hidden); fresh price
  and stock on every view; only approved merchants and new goods;
  persistent counting (one request per approved colourway per view;
  refusal at the limit with zero requests); provider failure handled as an
  empty result; kill switch (zero requests); retailer links disabled;
  desktop and mobile rendering without overflow or console errors.
- **Owner review:** positive; retain the current design. Desktop review
  and the reported mobile validation accepted on 2026-12-16.
- **Closeout (2026-12-16, verified):**
  - Removed: the temporary staging secrets (API key, access token,
    provider switch and the curation set, so no curation decisions are
    retained); the development usage limits and the kill-switch setting;
    the guard counter rows and the local safeguard. The real usage
    counters stay as the audit trail.
  - Staging redeployed from `main` without the shop (`bbed923`): `/shop`
    returns 404.
  - Production is unchanged (Worker `bf885323`, `/shop` 404, smoke checks
    pass).
  - Private record: `look-palette-private/t154f-closeout.md`.
  - Owner action left: revoke the dedicated staging Channel3 key in
    Channel3's dashboard.

## 3. Remaining commercial and contractual blockers

1. **Channel3 production agreement and written answers**
   (`CHANNEL3-READINESS.md` §6): retention of ids and derived colour
   evidence, image use, merchant rights, end-user terms (Publisher Terms
   §5) and disclosure wording (§9). Today's terms permit API testing.
2. **Image permissions** for provider-hosted photos (acceptable to the
   owner in principle), plus the Privacy Policy disclosure that photos load
   from Channel3's servers.
3. **Legal publication:** Terms §2A, Privacy §4.4 and "How we earn money"
   (`legal-review/SHOPPING-AMENDMENTS-DRAFT.md`,
   `AFFILIATE-DISCLOSURE-DRAFT.md` revision 6). Drafts only; publication
   needs separate approval. Professional review before commercial launch
   (O11).
4. **Account-wide spend protection** at Channel3 (spend cap, billing limit
   or written confirmation), and a separate production key.
5. **Usage alerts** (`SHOP-OPERATIONS.md`): required before activation.
6. **Merchant list**, decided during initial catalogue creation.
7. **Separate production approval** for activation.

## 4. Owner decisions

Made (2026-12-14 to 2026-12-15):

- Human-curated, automation-assisted catalogue; AI-assisted editorial
  decisions are acceptable and disclosed as such.
- Live experiment limits (above); staging only.
- Retain the current shop design.
- Provider-hosted images acceptable in principle.
- No "at no extra cost to you" claim; no absolute claim that commissions
  never influence selection; recommendations from participating retailers
  are based on seasonal suitability.
- Usage alerts required before commercial activation.
- Merchant list set during initial catalogue creation.
- LOOK PALETTE and VIA VENTURES are registered business names under the
  owner's sole-trader ABN.
- Operating model: progressively discover, assess and curate products into
  seasonal catalogues within the monthly discovery allowance; fetch fresh
  commercial details when customers browse.

Still open:

- Channel3 agreement terms and any production key arrangements.
- Production daily and monthly limits (the pilot's 8,000 requests a day
  and 200 credits a month are the current defaults).
- Launch timing and publication of the legal texts.

## 5. Moving to T17: final launch readiness

No further design or matching research milestones. T17 takes:

1. **Production catalogue:** deploy the catalogue and curation tables to
   production Convex; run the curation tool against them (ids and
   decisions only, as permitted), with discovery inside the monthly
   allowance.
2. **Initial catalogue creation** across the 12 seasons, deciding the
   merchant list as it goes.
3. **Usage alerts** as designed in `SHOP-OPERATIONS.md`.
4. **Production configuration:** separate Channel3 key, limits, kill
   switch off until launch, account-wide spend protection confirmed.
5. **Legal:** finalise and publish the Terms, Privacy and disclosure
   changes with approval, before activation.
6. **Launch copy:** replace "coming soon" and waitlist wording; enable
   retailer links (`linksEnabled`) only at launch.
7. **SEO at launch:** indexable season and category pages; product pages
   stay noindex.
8. **Launch checklist and rollback rehearsal** (`SHOP-OPERATIONS.md`),
   then the separate production approval.
9. **Newsletter activation requirements** from T16
   (`T16-COMPLETION-REPORT.md` §4), with activation as its own approval.
