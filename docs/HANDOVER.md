# Current state and working rules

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

Vercel still builds `main` as the rollback site. Its retirement review,
planned for 20 December (owner decision O6/D3), is **deferred until the
owner returns on 2027-01-05**. It holds no server secret. Deployment,
DNS and Worker details: `docs/DEPLOYMENT.md`, `docs/CLOUDFLARE.md`,
`docs/CLOUDFLARE-DNS-RUNBOOK.md`. Convex deploys are manual
(`npx convex deploy`); read-only checks use `--deployment-name`.

## Development freeze: 2026-12-16 to Tuesday 2027-01-05

The owner is away. Development is paused:
- no T17 implementation, catalogue discovery, API experiments, paid
  services or production deployments;
- production and staging stay as they are.

The catalogue is created in January from fresh inventory.

**Checked at the start of the freeze (2026-12-16):**
- **Production:**
  - Worker `bf885323` (`d8e30de`, deployed 2026-12-14).
  - `/shop` returns 404.
  - The newsletter routes return 404 and the newsletter is inactive.
  - Draft articles return 404.
  - Smoke checks pass.
- **Staging:**
  - Worker `8a985456` (`bbed923`), with the T16 drafts for review.
  - `/shop` returns 404.
  - Its 15-minute Cron Trigger does nothing, because there's no reconcile
    token.
- **Secrets and settings:**
  - No provider credential is held in any Worker secret, Convex
    environment, GitHub or CI.
  - No temporary provider setting remains.
- **Brevo:** API-key IP blocking is on (gate 4, option B). No Brevo
  production resources exist.
- **Local machine:**
  - No development server, review tool, scheduled job or LaunchAgent
    running.
  - The development Channel3 key (decision D7: kept for discovery) is only
    in the owner's gitignored `.env.local`, with owner-only permissions.
  - Private evidence is in `~/Development/look-palette-private`
    (owner-only).

## 2027 redesign

Branch `homepage-2027`. The owner approved its production release on
2026-12-27, as an exception to the freeze below. Confirm the live version
in the Cloudflare production workflow runs.

- `9724e47` and `e1c1bd4` saved the palette and earlier homepage work.
  `1a644c0` through `07e22b8` cover the homepage, shared design, page
  layouts and footer. `03a543d` updates the newsletter spelling check.
- `0dc14d8` adds the My palette disclosure. `1a6f198` adds the approved
  outfit cards and `b896e1a` adds the wheel icons. Hair examples and
  social previews retain their original imagery.
- `751067c` rewrites About, `7ea4b47` combines the color picker and palette
  comparison into Color Studio, and `e07394c` clarifies the assessment steps.
- The Privacy Policy date is set to 2026-12-27. The professional legal review
  (D6) is still outstanding and includes the My palette wording. On staging verify the responsive images,
  cached icons, keyboard navigation and device-only saving. Run the release
  smoke checks and confirm production gating for the shop, newsletter,
  drafts and analytics. Recheck session replay masking before any separate
  approval to restore analytics.

## Current state

| Task | State | Detail |
|---|---|---|
| T0–T14.8 | Complete and in production, except T14.6 step 5 | `docs/IMPLEMENTATION-PLAN.md` |
| T14.6 | PR A and PR B in production (Worker `bf885323`). Enforcement (step 5) **deferred to after 2027-01-05** | `docs/legal-review/T14.6-PROPOSED-SCOPE.md` |
| T15 | **Closed** 2026-12-16. Shop built and validated on private staging; production shopping off. Temporary provider configuration removed and the staging key revoked | `docs/T15-COMPLETION-REPORT.md` |
| T16 | **Closed** 2026-12-16. The six articles and the capsule were approved for publication on 2026-12-28; they go live two a week to 2027-01-18 (`docs/BLOG.md`, "Articles"). Newsletter ready but inactive; issue 1 approved, subject to its sending requirements | `docs/T16-COMPLETION-REPORT.md`, `docs/NEWSLETTER-READINESS.md` |
| T17 | **Plan accepted**; frozen until 2027-01-05 | `docs/T17-PLAN.md` |

`main` is ahead of production: everything merged since `d8e30de` is gated
off in production or unpublished. Releasing it to production is a separate
approval.

## On return (2027-01-05), in order

1. **Owner decisions D1–D6** (`T17-PLAN.md` §6):
   - D1: basis for storing ids and decisions;
   - D2: spend protection;
   - D3: catalogue size;
   - D4: alert channel fallback;
   - D5: production limits;
   - D6: professional legal review.
     Include the My palette storage disclosure in this review.
2. **Deferred reviews:**
   - Vercel retirement;
   - T14.6 step 5: `FORM_AUTH_REQUIRED=true` on production Convex, then
     verify that website forms still work and that every public mutation
     rejects missing and wrong secrets.
3. **T17 development:**
   - T17.1: production shop data path and on/off switch;
   - T17.2: usage alerts;
   - T17.4: launch copy and entry points;
   - then T17.3, the catalogue from fresh inventory.

## Outstanding owner tasks

- **Editorial:** review the "How we write" text and approve its publication. The
  six articles and the Soft Autumn capsule are approved; release them on the
  dates in `docs/BLOG.md`, "Articles".
- **Channel3:**
  - a production API key, created when T17 configuration needs it;
  - payouts (Stripe) and the name the account is in (`OWNER-DECISIONS.md`
    B1);
  - the written answers are still outstanding (`CHANNEL3-READINESS.md`
    §6).
- **Legal:** commission the professional review (D6). Package:
  - Terms §2A and Privacy §4.4;
  - the affiliate disclosure and "How we earn money";
  - the newsletter privacy draft;
  - the footer postal address (`NEWSLETTER-READINESS.md` §5).
- **Newsletter:** choose the mailing address after the legal review.
- **Housekeeping:**
  - check the stored Workers Logs redaction in the dashboard;
  - delete the 15 synthetic dev Convex records listed in the T14.6 scope
    document, if not already done;
  - the remaining real-device accessibility and Safari checks.

## Commercial launch requirements (shopping)

Blockers (`T17-PLAN.md` §4):
1. Production shop data path and on/off switch.
2. Usage alerts.
3. Launch catalogue and merchant list.
4. Production Channel3 key and payouts.
5. D1 and D2.
6. Professional review and publication of the shopping legal texts.
7. Launch copy, entry points and retailer links switched on.
8. Codex review, staging rehearsal, then a dark production deploy and the
   switch-on, each with approval.

Newsletter activation (`T16-COMPLETION-REPORT.md` §4) runs in parallel and
never holds shopping back.

## Key documents

| Topic | Document |
|---|---|
| Plan, status, release evidence per task | `docs/IMPLEMENTATION-PLAN.md` |
| Backend security design, rollout, rollback | `docs/BACKEND-SECURITY.md` |
| T14.6 scope, decisions, staging and production evidence | `docs/legal-review/T14.6-PROPOSED-SCOPE.md` |
| Owner decisions (legal and privacy) | `docs/legal-review/OWNER-DECISIONS.md` |
| Retention and deletion | `docs/legal-review/RETENTION-AND-DELETION-PROCEDURE.md` |
| Claims in legal text ↔ code | `docs/legal-review/LEGAL-CLAIM-TRACEABILITY.md` |
| Newsletter (inactive) | `docs/NEWSLETTER.md`, `docs/NEWSLETTER-READINESS.md` |
| Shop and curation | `docs/SHOP-ARCHITECTURE.md`, `docs/SHOP-OPERATIONS.md`, `docs/SHOP-MERCHANT-POLICY.md`, `docs/CHANNEL3-READINESS.md` |
| Final commercial readiness | `docs/T17-PLAN.md`, `docs/T15-COMPLETION-REPORT.md`, `docs/T16-COMPLETION-REPORT.md` |
| Editorial | `docs/EDITORIAL.md`, `docs/BLOG.md` |
| Tests and browser checks | `docs/TESTING.md` |
| Layout and visual design | `DESIGN.md` |
