# T15 seasonal shopping — handover

Status as of 2026-12-14, main `d8e30de`. Written when implementation moved
to Codex. Read with `IMPLEMENTATION-PLAN.md` ("Seasonal shopping (T15)",
"T15.4 plan") and `SHOP-ARCHITECTURE.md`.

## Where things stand

| Task | State | Where |
| --- | --- | --- |
| T15.0 plan, T15.1 synthetic adapter prototype | Complete (plan rows recorded in #41) | — |
| T15.2 controlled Channel3 experiments | Complete. API technically suitable; the matcher is not accurate enough to publish on its own. Results kept private (not in this public repository). | `CHANNEL3-READINESS.md` §8 (technical observations only) |
| T15.3 human-curated catalogue (preview only, synthetic data) | **Merged** `bfc7099` (#40). Production shopping stays off. | `SHOP-ARCHITECTURE.md` "Curation" |
| T15.4 step a: catalogue and curation storage (synthetic data) | **PR #41 open**, ready for review, head `f31a959`. One commit behind main (T14.6 PR B, `d8e30de`); merges cleanly but must be brought up to date and re-checked before merge. | `SHOP-ARCHITECTURE.md` "Storage" (on the branch) |
| T15.4 steps b–g | Not started. See below. | `IMPLEMENTATION-PLAN.md` "T15.4 plan" |

Production check (2026-12-14): `/shop`, a season, a category and a product
URL all return 404 on lookpalette.com; no shop entries in the sitemap; no
shop links on the homepage.

## What T15.3 and T15.4a built

- **Curation gate** (`src/lib/shop/curation.ts`): only colourways a person
  approved for a season appear. Approval needs at least one season plus
  confirmed imagery and colour; rejection needs a reason; name-only colour
  can't be approved; an approval goes stale when the colour evidence changes
  (hashed fingerprint). The matching engine only suggests seasons, and shop
  pages and components must not import it (test-enforced).
- **Offer policy** (`src/lib/shop/offers.ts`): exactly that colourway, in
  stock, new, approved merchant. Synthetic edge cases cover used,
  unapproved-merchant and unknown-stock offers.
- **Curation tool** (`npm run shop:curate -- --reviewer=<name>`): local
  (127.0.0.1:4316, strict CSP), synthetic fixtures only; engine suggestions
  hidden until requested; writes through the shop's own rules.
- **Storage** (#41, `src/lib/shop/store/`): `CatalogueStore` (curated
  colourway ids, our category, active or retired) and `CurationStore`
  (decisions plus append-only history). Only owned fields can be stored; a
  retention policy allows `fixtures` only. In-memory adapter with JSON
  snapshots; `fixture-store.json` is the synthetic catalogue, read-only in the
  app. `tests/shop-store.test.ts` is the contract the Convex adapter must pass.
- **Customer copy**: American English, quiet "<Season> pick" label on product
  pages, no approval-process wording, one short color caveat.
- **Fixes**: WebKit product-page overflow; related seasons deduplicated in
  the shop; e2e guard accepts WebKit's cancelled-prefetch report for links
  with a query string.

## Outstanding work and dependencies

1. **Merge #41** after review: update it with main (it is behind
   `d8e30de`), let CI rerun, then squash-merge on owner approval.
2. **Step b, Convex adapter.** Dependency met in part: T14.6 PR B is merged
   (`d8e30de`). The owner asked for Convex planning to start only once PR B
   is merged, **released and validated** in production. Reuse T14.6's
   server-authentication pattern; don't modify T14.6's files or work.
3. **Step c, server-only Channel3 provider** (synthetic payloads until live
   staging is authorised). Note: an earlier, uncommitted T15.1 prototype
   exists in a separate worktree (below); it predates T15.3/T15.4a and would
   need reconciling, not merging as is.
4. **Step d, persistent usage enforcement**: required before any customer
   traffic.
5. **Steps e–g**: fresh offer verification, private staging validation (needs
   Channel3 permission and owner approval for live calls), commercial
   readiness (merchant list, affiliate disclosure and Terms, entry points,
   monitoring, rollback, separate production approval).
6. **Channel3 written answers** (`CHANNEL3-READINESS.md` §6) remain
   outstanding and gate storing any real provider data.
7. **Matching improvements** are backlog only (`SHOP-MATCHING-BACKLOG.md`),
   with holdout validation; not scheduled.

## Decisions to keep

- Human-curated, automation-assisted catalogue; the engine never publishes.
- Exact colourway ids; reject substituted or unverifiable colourways.
- Offer-level availability; no second-hand or unapproved merchants.
- Extended garment references stay **off**; no shade merge; no threshold
  changes from the small T15.2 sample.
- No live Channel3 calls, persistent real Channel3 data, deployments or
  production activation without explicit owner approval.
- Private evaluation results never go in this public repository.
- Product and engineering philosophy: `IMPLEMENTATION-PLAN.md`.

## Branches and worktrees (T15-related)

| Branch | Notes |
| --- | --- |
| `feat/t15.4a-catalogue-storage` | PR #41 (open). |
| `feat/t15.3-curated-catalogue` | Merged as `bfc7099`; can be deleted. |
| `t15/seasonal-shopping` | Worktree `look-palette-worktrees/t15`, at `dcc9975`, with **uncommitted** T15.0/T15.1 work: `docs/T15-SEASONAL-SHOPPING.md`, `scripts/channel3-check.ts`, `scripts/channel3-private.ts`, `src/lib/shop/channel3.ts`, `src/lib/shop/request-budget.ts` and edits to shop pages, `provider.ts` and `colour-match.ts`. It holds no credentials (the private script reads the key from a file descriptor). Superseded in part by T15.3/T15.4a; review before reuse or discard. |
| `codex/t15-planning` | Worktree under `~/.codex/worktrees/t15-planning`, at `dcc9975`, no changes. |
| `docs/t15-handover` | This document. |

## Running and testing

- `npm run test` (unit), `npm run build:e2e` then
  `LOOK_PALETTE_SHOP_PREVIEW=1 npx playwright test` (Chromium).
- WebKit: `E2E_ALL_BROWSERS=1 LOOK_PALETTE_SHOP_PREVIEW=1 npx playwright test e2e/shop.spec.ts --project=webkit`
  (CI installs Chromium only).
- Local shop preview needs `LOOK_PALETTE_SHOP_PREVIEW=1` at build **and**
  run time. Vercel previews show the synthetic shop (behind Vercel login).

## Housekeeping outside the repository

- The private T15.2 review tool and the owner's blind judgements live outside
  the repository on the owner's machine. Its local server keeps Channel3
  responses in memory and exits by itself 72 hours after it started; stop it
  sooner with its "Stop server" button.
- The development Channel3 key is in `.env.local` only. Rotate or revoke it
  when T15 testing ends, or if the machine or repository access changes.
