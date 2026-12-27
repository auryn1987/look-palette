# Deployment, environments and rollback

> **Production moved to Cloudflare Workers on 2026-12-06.** lookpalette.com is
> served by the `look-palette` Worker. Vercel stays fully configured as the
> rollback target until at least 2026-12-20, and still deploys every merge to
> main so it stays current. See `docs/CLOUDFLARE.md` and
> `docs/CLOUDFLARE-DNS-RUNBOOK.md` (final state and rollback).

## Environments

| Environment | Trigger | URL | Convex deployment | Analytics |
|---|---|---|---|---|
| Production (Cloudflare) | Manual, approved `cloudflare-production.yml` run on `main` | https://lookpalette.com | Production, via the Worker's `CONVEX_PROD_URL` secret | After consent |
| Vercel production (rollback target) | Merge to `main` | `*.vercel.app` production deployment; lookpalette.com only after a rollback | Production, via `CONVEX_PROD_URL` | After consent |
| Preview | Push to any other branch | `*.vercel.app` | `woozy-starling-17` (dev), via `CONVEX_PREVIEW_URL` | None |
| Local | `npm run dev` / `npm run dev:all` | http://localhost:3000 | Local Convex, via `NEXT_PUBLIC_CONVEX_URL` or `CONVEX_URL` | None |
| Cloudflare staging | Manual (`cloudflare-staging.yml`) | https://look-palette-staging.benjamin-curtain.workers.dev | `woozy-starling-17` (dev), via the Worker's `CONVEX_PREVIEW_URL` secret | None |

The environment is chosen in `src/lib/app-environment.ts` from Vercel's
`VERCEL_ENV`. A server on Vercel without a recognised `VERCEL_ENV` is treated as
a preview. On Cloudflare it comes from `LOOK_PALETTE_ENV`; only `production`
is production, and anything else in a Worker is a preview.

`src/lib/convex-server.ts` picks the Convex URL:

- **Production** reads `CONVEX_PROD_URL` only.
- **Preview** reads `CONVEX_PREVIEW_URL` only and never falls back to
  `CONVEX_PROD_URL`. If it is missing, the forms return 503.
- **Everywhere except production**, a URL equal to `CONVEX_PROD_URL` is refused.

`tests/environment-isolation.test.ts` and `tests/api-isolation.test.ts` cover
these rules.

## Environment variables

Never commit values. `.env.example` lists the names.

| Variable | Vercel scope | Purpose |
|---|---|---|
| `CONVEX_PROD_URL` | Production only (target) | Production Convex URL |
| `CONVEX_PREVIEW_URL` | Preview only | Non-production Convex URL for previews |
| `CONVEX_DEPLOY_KEY` | None (target) | Not used by any build; see "Convex releases" |
| `OPENAI_API_KEY` | None | Paid-AI photo analysis is deferred indefinitely (see `IMPLEMENTATION-PLAN.md`): there is no route, and `src/lib/photo-analysis` takes the key as an argument. Do not add it to any environment. |
| `NEXT_PUBLIC_SITE_URL` | Optional | Overrides the canonical site URL |

## Release workflow

1. Branch from `main` (`v1.0/<task>`).
2. Open a pull request. CI runs lint, type-check, unit tests, build, a smoke
   test and Playwright browser tests (`.github/workflows/ci.yml`; see
   `docs/TESTING.md`). Vercel builds a preview.
3. Check the preview:
   - `npm run smoke -- <preview-url>` (set `VERCEL_AUTOMATION_BYPASS_SECRET` if
     the preview is protected). For one-off requests to a protected preview,
     `npx vercel curl <path> --deployment <preview-url>` handles the bypass.
   - Submit the waitlist or contact form if the change touches them, and
     confirm the record appears in the **dev** deployment
     (`npx convex data waitlist` against `woozy-starling-17`), not production.
4. Get approval, then squash-merge. `main` is protected: a pull request and
   passing `ci` and `cloudflare` checks are required.
5. Vercel deploys its (rollback) production automatically. Production on
   Cloudflare needs a separate approved deploy: Actions → Cloudflare
   production → Run workflow on main → `deploy production` → approve. The
   workflow smoke-tests https://lookpalette.com afterwards. Watch Workers →
   `look-palette` → Observability for 15 minutes. Cloudflare Web
   Analytics loads only in the browser after consent (`src/components/consent/`),
   so the smoke test requires its marker to be absent from every page's
   HTML. After a release that changes
   consent, check each choice in a browser on production: nothing loads before
   Accept or after Decline, and the self-assessment never loads it. To turn
   analytics and the banner off, set `analyticsSuspended` to true
   (`src/lib/app-environment.ts`) and restore the matching Privacy Policy
   wording. Analytics load only on lookpalette.com: the Vercel rollback
   deployment shows the banner at its own address but loads nothing there.

Consent modes (`getConsentMode`): production is `live`, or
`off` while suspended; previews are `inert` (banner and preferences work, analytics
never load); local builds are `off`, or `mock` with
`LOOK_PALETTE_E2E_MOCK_ANALYTICS=1` (`npm run build:e2e`), which is ignored on
Vercel.

The build command is pinned to `npm run build` in `vercel.json`, which overrides
the dashboard setting. `tests/build-safety.test.ts` fails if any install or
build script invokes Convex.

## Convex releases

Convex functions are **not** deployed by Vercel or CI. Push them by hand.

> **Warning:** `npx convex deploy` targets the **production** deployment when
> `CONVEX_DEPLOYMENT` is set (it is, in `.env.local`). Only run it for an
> approved production release.

- **Dev / preview deployment:** run `npx convex dev --once` with
  `woozy-starling-17` selected (`npx convex deployment select
  dev/vercel-preview`). `convex dev` can only push to dev deployments.
- **Production:** after approval, `npx convex deploy`. Confirm the target it
  prints before accepting.

Rules:

- Schema changes are additive: new tables and `v.optional` fields only. Remove
  fields in a later release, after no code reads them.
- Deploy Convex **before** merging Next.js code that depends on it. The
  previous Next.js deployment must keep working against the new functions, so
  a frontend rollback is always safe.

## Rollback

Known-good production revision before v1.0 work:

| | |
|---|---|
| Commit | `b56872a` (git tag `prod-2026-09-29-b56872a`) |
| Vercel deployment | `dpl_3JrkK3Rdss2UA3eiEF4F6wSFmvca` |
| Deployment URL | https://look-palette-ctuafpnxk-auryn1987s-projects.vercel.app |

### Frontend (Cloudflare, current production)

Current production: Worker version `62d036af-354a-4149-9aa4-6cac0df74e64`
(tag `82205e1`, T14, 2026-12-11). Previous: `2c4b91b9` (tag `fabbe52`, T13).

- Bad release: Workers → `look-palette` → Deployments → previous version →
  Rollback (instant; secrets are kept).
- Back to Vercel entirely: `docs/CLOUDFLARE-DNS-RUNBOOK.md`, "Rollback to
  Vercel".

### Frontend (Vercel, before 2026-12-06 or after a rollback to Vercel)

1. Vercel dashboard → look-palette → Deployments → pick the last good
   production deployment → **Instant Rollback**. Or from the CLI:
   `npx vercel rollback <deployment-url>`.
2. No rebuild is needed; the domain switches in seconds.
3. Instant Rollback stops new `main` deployments from being assigned to the
   domain automatically. When the fix is merged, promote the new deployment
   (dashboard **Promote**, or `npx vercel promote <deployment-url>`).
4. Run the production smoke test.
5. Revert the bad commit on `main` through a pull request so `main` matches
   production again.

### Backend (Convex)

Convex has no one-click rollback. Because releases are additive, roll back by
redeploying the previous functions from the last good commit
(`git checkout <sha> -- convex && npx convex deploy`, after approval). Restore
data from a Convex backup (dashboard → Backups) only as a last resort.

### Feature flags

New features ship behind environment-variable flags, defaulting to off, so
they can be switched off in Vercel and redeployed without a code rollback.
