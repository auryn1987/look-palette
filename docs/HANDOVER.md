# Development handover (2026-12-14)

A starting point for whoever continues development. It lists where things
stand and links the documents that hold the detail. The repository is
**public**: no secret values, private experiment results, provider product
data or personal data belong in it.

## Working rules

- Every change ships as its own small PR. The owner approves each step
  separately: merging, each staging or production deployment, production
  environment variables or secrets, production Convex deploys, and any
  dashboard change. Approval for one step does not carry over to the next.
- Reports separate verified facts from assumptions. Security claims rest
  on evidence from the code or package contents.
- Production checks avoid customer writes: send invalid input so the
  Convex mutation rejects it, and print counts, never rows.
- Secrets are never printed, logged, committed, put in URLs or client
  bundles. Staging and production credentials are separate. No server
  secret on Vercel without separate approval. Do not expand API token
  permissions.
- Do not run polling loops while waiting for scheduled jobs; record the
  expected time and the verification command, and check later.
- Product philosophy: practical accuracy over theoretical certainty;
  automation plus human curation; proportionate engineering; honest but
  useful customer copy (see `docs/IMPLEMENTATION-PLAN.md`, T15).
- UI work follows `DESIGN.md` and `scripts/layout-audit.mjs`
  (`docs/TESTING.md`). This Next.js version differs from older ones: read
  `node_modules/next/dist/docs/` before changing framework code (`AGENTS.md`).

## Environments

| | Staging | Production |
|---|---|---|
| Website | Cloudflare Worker `look-palette-staging` (workers.dev) | Cloudflare Worker `look-palette` (lookpalette.com) |
| Convex | dev `woozy-starling-17` | prod `proper-albatross-541` |
| Deploy | GitHub environment `cloudflare-staging` (`main` only) | `cloudflare-production` (`main` only, owner approves each run) |

Vercel still builds `main` as the rollback site until the 20 December
review (owner decision O6/D3); it holds no server secret. Deployment,
DNS and Worker details: `docs/DEPLOYMENT.md`, `docs/CLOUDFLARE.md`,
`docs/CLOUDFLARE-DNS-RUNBOOK.md`. Convex deploys are manual
(`npx convex deploy`); read-only checks use `--deployment-name`.

## Current state

| Task | State | Detail |
|---|---|---|
| T0–T14.8 | Complete and in production, except T14.6 | `docs/IMPLEMENTATION-PLAN.md` |
| T14.6 PR A | In production (`d7e0a85`, Worker `61e434d3`) | `docs/legal-review/T14.6-PROPOSED-SCOPE.md` |
| T14.6 PR B | Merged `d8e30de`; **production Convex deployed and verified; production Worker release not started** | Same file, "PR B production release" |
| T14.7 | In production (`1b72a28`, Worker `d08e2f11`, the live version) | `docs/IMPLEMENTATION-PLAN.md` |
| T15.3 | Merged `bfc7099`, preview only (`/shop` 404s in production) | `docs/SHOP-ARCHITECTURE.md`, `docs/SHOP-MATCHING-BACKLOG.md` |
| T15.4a | Open PR #41 (storage interfaces, synthetic data) | `docs/IMPLEMENTATION-PLAN.md`, "T15.4 plan" |

## Outstanding, in order

1. **T14.6 PR B, rollout step 4** (owner approval given 2026-12-14 for
   steps 3–4; step 3 is done). Production Convex runs PR B while the live
   Worker does not, so only the global form limits apply and the §3.3
   Privacy Policy amendment is not yet published. Either finish step 4
   promptly or roll production Convex back; the scope document gives both
   paths. Before step 4:
   - the production `CONVEX_SERVER_SECRET` must be **regenerated** (no copy
     of the current value was kept): set the new value on production Convex,
     then the same value plus a new `RATE_LIMIT_KEY_SECRET` on the
     production Worker;
   - if the release is not on 2026-12-14, change the Privacy Policy
     "Last updated" date (`src/lib/legal/documents.ts`) to the release date
     in a small PR first;
   - then the `cloudflare-production` workflow from `main` (owner
     approves), production verification without customer writes, and a
     closeout docs PR.
2. **T14.6 step 5** after the 20 December Vercel review:
   `FORM_AUTH_REQUIRED=true` on production Convex and verification that
   every public mutation rejects missing and wrong secrets. T14.6 closes
   then. `NEWSLETTER_BACKEND_ENABLED` stays unset until newsletter launch
   (`docs/NEWSLETTER.md` §11).
3. **Owner actions:** check stored Workers Logs redaction in the
   dashboard; delete the 15 synthetic dev Convex records listed in the
   T14.6 scope document.
4. **T15.4a (#41)**: review and merge when approved. T15.4b (Convex
   adapter) waits for T14.6 PR B to be released and validated in
   production. No live provider calls, provider data storage or shop
   activation without approval (`docs/CHANNEL3-READINESS.md`).
5. Vercel retirement decision (20 December review), analytics (suspended),
   newsletter launch gates, real-device Safari checks
   (`docs/IMPLEMENTATION-PLAN.md`, open follow-ups).

## Key documents

| Topic | Document |
|---|---|
| Plan, status, release evidence per task | `docs/IMPLEMENTATION-PLAN.md` |
| Backend security design, rollout, rollback | `docs/BACKEND-SECURITY.md` |
| T14.6 scope, decisions, staging and production evidence | `docs/legal-review/T14.6-PROPOSED-SCOPE.md` |
| Owner decisions (legal and privacy) | `docs/legal-review/OWNER-DECISIONS.md` |
| Retention and deletion | `docs/legal-review/RETENTION-AND-DELETION-PROCEDURE.md` |
| Claims in legal text ↔ code | `docs/legal-review/LEGAL-CLAIM-TRACEABILITY.md` |
| Newsletter (inactive) | `docs/NEWSLETTER.md` |
| Shop and curation | `docs/SHOP-ARCHITECTURE.md`, `docs/SHOP-MATCHING-BACKLOG.md`, `docs/CHANNEL3-READINESS.md` |
| Tests and browser checks | `docs/TESTING.md` |
| Layout and visual design | `DESIGN.md` |
