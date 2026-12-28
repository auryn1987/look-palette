# Cloudflare Workers hosting (migration from Vercel)

Status (2026-12-06): **production.** lookpalette.com has been served by the
`look-palette` Worker since 2026-12-06. Vercel is kept as the rollback target
until at least 2026-12-20. Final DNS, zone settings and rollback:
`docs/CLOUDFLARE-DNS-RUNBOOK.md`.

| | |
|---|---|
| Production | https://lookpalette.com (custom domain on `look-palette`; `www` redirects 308 at the edge) |
| Staging URL | https://look-palette-staging.benjamin-curtain.workers.dev |
| Staging Worker | `look-palette-staging` (workers.dev, `noindex`) |
| Production Worker | `look-palette` (no workers.dev URL; CPU limit 300 ms) |
| Cloudflare account | Benjamin.curtain@gmail.com's Account, **Workers Paid** (since 2026-12-05); also hosts `ozzy-office` and `petri-exe` (petriexe.com) |

## Architecture

- **vinext 1.4.7** (Cloudflare's recommended Next.js-on-Workers runtime, a Vite
  reimplementation of the Next.js API) builds the same `src/app` code. Vercel
  keeps building it with Next.js 16.4.6; both builds work from one branch.
- `vinext init --platform=cloudflare --cdn-cache=static-assets
  --data-cache=none --image-optimization=none --prerender`:
  - **static-assets**: the 29 static routes are prerendered at build time, as
    Next.js does on Vercel, and served from Workers Static Assets through the
    Worker. Dynamic routes (`/shop/*`, unknown URLs, `/api/*`) render in the
    Worker. Since 2026-12-28 so do the blog, the palette guides and the
    sitemap, so scheduled articles go live by date (`BLOG.md`).
  - **No data cache**: the app has no ISR, `revalidate`, `"use cache"` or
    `revalidatePath`/`revalidateTag`.
  - **No image optimiser**: Vercel's `/_next/image` already returns every AVIF
    byte-for-byte at every width (measured for 15 image/width pairs), so
    Cloudflare Images would add cost for no change. Cloudflare builds set
    `images.unoptimized` (`next.config.ts`) and link images directly.
- No KV, R2, D1, Durable Objects, Images, Queues or other billable services.
- `worker/index.ts` wraps vinext's handler and applies `worker/response-policy.ts`:
  - pages: `Cache-Control: public, max-age=0, must-revalidate` (Vercel's value;
    vinext sends `s-maxage=31536000` for prerendered pages);
  - `Strict-Transport-Security: max-age=63072000` (Vercel's default);
  - `X-Robots-Tag: noindex, nofollow` on every response unless
    `LOOK_PALETTE_ENV=production`.
- `cloudflare.config.ts` defines the Worker. `runWorkerFirst` sends every
  request through the Worker (so the prerender cache under `/_vinext/` is never
  served raw) except `/_next/static/*` and the files in `public/`, which are
  free static-asset requests.

### Commands

Node.js 22.12 or later (CI uses 24).

```bash
LOOK_PALETTE_ENV=preview npm run build:cloudflare     # guarded build (see below)
npm run preview:cloudflare -- --port 3200              # run the build in workerd
npm run deploy:cloudflare                              # cf deploy --prebuilt
```

`npm run dev:cloudflare` runs the vinext dev server. Vercel scripts (`dev`,
`build`, `start`, `build:e2e`) are unchanged.

## Environments and Convex isolation

Cloudflare has no `VERCEL_ENV`. The environment is explicit:

| `LOOK_PALETTE_ENV` | Where | Environment | Convex | Shop | Analytics |
|---|---|---|---|---|---|
| `production` | `look-palette` Worker | production | `CONVEX_PROD_URL` only | 404 | after consent (`live`) |
| `preview` | `look-palette-staging` Worker | preview | `CONVEX_PREVIEW_URL` only | 404 unless `LOOK_PALETTE_SHOP_PREVIEW=1` | `inert` |
| `local` | local Next.js only | development | `CONVEX_URL` / `NEXT_PUBLIC_CONVEX_URL` | with `LOOK_PALETTE_SHOP_PREVIEW=1` | `off` / `mock` |
| missing, unknown, malformed | inside a Worker | **preview** (fails closed) | `CONVEX_PREVIEW_URL` only | 404 | `inert` |

Rules (`src/lib/app-environment.ts`, `src/lib/convex-server.ts`,
`src/lib/shop/access.ts`):

- Only the exact value `production` is production. Anything else in a Worker,
  including `local` and a missing value, is preview.
- Preview never reads `CONVEX_PROD_URL` and refuses a URL equal to it.
- The staging Worker declares only the `CONVEX_PREVIEW_URL` secret, and the
  production Worker only `CONVEX_PROD_URL` (`cloudflare.config.ts`), so staging
  has no production URL to fall back to.
- Vercel and Cloudflare variables together are treated as preview.
- The consent banner is visible on staging and in production. Staging is `inert`: the banner, preferences and the footer's
  "Privacy choices" control render so they can be reviewed, but the
  analytics script never loads. Production is `live`: Cloudflare Web Analytics
  loads after the visitor accepts. Setting `analyticsSuspended` to true makes
  it `off`: no banner, no control, no analytics. The mode is fixed at build time by
  `getConsentMode`. The smoke test requires the consent UI to be absent unless
  `SMOKE_EXPECT_CONSENT_UI=true`, which every workflow now sets. Cloudflare RUM injection and Zaraz are
  disabled by the zone Configuration Rule, not by the app.
- **Web Analytics** is the only analytics vendor. The app adds the manual
  beacon itself after consent (`src/components/consent/vendors.ts`); it
  reports to `cloudflareinsights.com`, not through the zone. It loads only on
  the exact host `lookpalette.com`, never on workers.dev or Vercel. Automatic
  injection must stay off (Web Analytics setup and the Configuration Rule):
  an injected beacon would ignore consent, and the self-assessment would hide
  its questions because it refuses to run beside a tracker. Cloudflare drops
  query strings, so UTM tags do not appear in its reports.
- `robots.txt` comes from the app (`src/app/robots.ts`, since T12). Before
  that the Worker returned 404 for it, and Cloudflare's edge answered instead
  with its content-signals policy text (comments only, no rules, no
  `Sitemap:` line) on both lookpalette.com and workers.dev. With the app's
  file deployed to staging (2026-12-08), the edge passed it through
  unchanged. Smoke checks that `robots.txt` names the sitemap, so a Cloudflare
  setting that replaced it would fail the production smoke. See docs/BLOG.md.
- Rate limiting reads the platform's own client-IP header: `cf-connecting-ip`
  on Cloudflare, `x-forwarded-for` on Vercel (`src/lib/client-ip.ts`).

### Build guard

`scripts/cloudflare-build.mjs` (`npm run build:cloudflare`) refuses to build when:

- `LOOK_PALETTE_ENV` is not `production` or `preview`;
- `VERCEL` or `VERCEL_ENV` is set, or `LOOK_PALETTE_E2E_MOCK_ANALYTICS` is set;
- a production build has `LOOK_PALETTE_SHOP_PREVIEW`;
- `.env`, `.env.local`, `.env.production` or `.env.production.local` exists.
  vinext loads dotenv files like Next.js, and `.env.local` holds
  `CONVEX_PROD_URL`. Build in CI or a clean checkout (`git worktree add`).

After the build it fails if any Convex deployment hostname, or any Convex URL
present in the build environment, appears in the output. Convex URLs reach the
Worker only as runtime secrets.

### Secrets and variables

Never commit values. Secrets persist across deploys; plain variables come from
`cloudflare.config.ts` on every deploy.

| Name | Worker | Type | Value |
|---|---|---|---|
| `LOOK_PALETTE_ENV` | both | text (from config) | `production` / `preview` |
| `CONVEX_PREVIEW_URL` | staging | secret | URL of the dev deployment `woozy-starling-17` (region `ap-southeast-2`) |
| `CONVEX_PROD_URL` | production | secret | production Convex URL; the owner stores it as the `cloudflare-production` environment secret, and the first production deploy passes it to the Worker |
| `LOOK_PALETTE_SHOP_PREVIEW` | staging, optional | text (from config) | `1` only for a build with `LOOK_PALETTE_SHOP_PREVIEW=1` |
| `CONVEX_SERVER_SECRET` | both, from the T14.6 PR B rollout | secret | the same value as that environment's Convex deployment; different per environment (`docs/BACKEND-SECURITY.md`) |
| `RATE_LIMIT_KEY_SECRET` | both, from the T14.6 PR B rollout | secret | Worker only (never on Convex or Vercel); key for the form and newsletter client keys; different per environment |

The dev deployment's URL includes its region (Convex dashboard → deployment
settings → URL); the form without the region returns 404.

First deploy of a Worker with a secret (a secret cannot be set before the
Worker exists):

```bash
umask 077
printf '{"CONVEX_PREVIEW_URL":"https://…"}' > /tmp/secrets.json
CLOUDFLARE_ACCOUNT_ID=… npx cf deploy --prebuilt --secrets-file /tmp/secrets.json
rm /tmp/secrets.json
```

Later changes: Cloudflare dashboard → Workers → the Worker → Settings →
Variables and secrets, or `npx cf workers secrets update`.

## Behavioural differences from Vercel

Verified on staging unless noted.

| Area | Vercel (lookpalette.com) | Cloudflare staging | Impact |
|---|---|---|---|
| Image URLs | `/_next/image?url=…&w=…` srcset; returns the original file | direct `/models/…avif`; same bytes | none for visitors; no srcset in HTML |
| Missing public file (e.g. `/models/x.avif`) | Next.js 404 page | plain 404, no body | negligible |
| `/fonts/Inter-VariableFont_opsz,wght.ttf` (unused public copy) | 200 | 307 to `%2C` form, then 200 | none; pages load a comma-free copy |
| Robots meta on dynamic pages | `<meta …/>` | `<meta …>` | none |
| `http://` → `https://` | 308 | zone setting "Always Use HTTPS" (301), see runbook | none in practice |
| `www` → apex | 308 (Vercel domain) | zone redirect rule (308), see runbook | none |
| Quiz hydration | questions render before `load` | header links hydrate before the quiz | fixed: `QuizExitScript` installs the full-page-load exits during parsing |
| `export const runtime = "nodejs"` | honoured | ignored (all routes run on Workers) | none |
| `/api/*` rate limit store | per function instance | per Worker isolate | equivalent (both best effort). T14.6 PR B moves the form limits to Convex, shared by both |
| Runtime logs | Vercel runtime logs | Workers Logs: console output only, request logs off, query strings redacted | no request URLs or visitor details are stored |
| Security headers (T14.6) | HSTS only | HSTS plus `nosniff`, Referrer-Policy, `X-Frame-Options: DENY` and Permissions-Policy; staging adds a report-only CSP | none for visitors; Vercel (rollback only) is not changed |

Same on both (verified): routes and status codes, trailing-slash 308s, 404
pages, all 12 guides, sitemap (no shop), `robots.txt` absent (404 on both),
SEO titles and metadata, shop 404s with no shop text in production builds,
`/api/seasonal-analysis` 404, analytics absent, no cookies.

## Measurements (2026-12-05)

From Melbourne, cold browser cache, median of 5 (Chromium, Playwright).

| Page | Vercel LCP / load / transfer | Cloudflare LCP / load / transfer |
|---|---|---|
| `/` desktop | 272 / 260 ms / 2,886 KB | 204 / 207 ms / 2,479 KB |
| `/palettes/warm-autumn` desktop | 196 / 264 ms / 2,837 KB | 172 / 194 ms / 2,440 KB |
| quiz desktop | 192 / 204 ms / 1,212 KB | 168 / 171 ms / 850 KB |
| `/` mobile (Pixel 7) | 224 / 271 ms / 2,098 KB | 184 / 185 ms / 1,684 KB |
| `/palettes/warm-autumn` mobile | 204 / 202 ms / 1,488 KB | 160 / 173 ms / 1,082 KB |

Server TTFB (curl, median of 10): Vercel 87–92 ms, Cloudflare 61–73 ms for
pages, 82 ms for unknown-URL 404s. One location only; not a global benchmark.

### Worker CPU time per request

Measured with `wrangler tail` at a low request rate (55 of 56 requests
captured), confirmed by Workers analytics.

| Request | CPU |
|---|---|
| Prerendered page (all 12 guides, home, tools, quiz) | 2–5 ms (up to 9 ms on a cold isolate) |
| RSC navigation / prefetch | 0–2 ms |
| Redirect, sitemap | 0.5–2 ms |
| `/api/subscribe`, `/api/contact` | 1–4 ms (Convex time is wall time, not CPU) |
| **Unknown URL 404 (rendered)** | **8–67 ms** |
| **Shop routes (404 in production)** | **20–72 ms** |
| Public images, fonts, `/_next/static` | not a Worker request |

Worker invocations per page view (desktop, scrolled; documents plus `<Link>`
prefetches): 9–21, about 12 on average. Next.js prefetches the same way on
Vercel.

## Cost

Static asset requests are free and unlimited on both plans. Nothing else
billable is used.

### Workers Free (previous plan)

- 100,000 Worker requests per day ≈ **5,000–10,000 page views per day**
  (at 9–21 requests each). Over the limit, every Worker request fails with
  error 1027 until 00:00 UTC (10:00–11:00 in Sydney). A traffic spike would
  take the site down for the rest of the UTC day.
- 10 ms CPU per request: prerendered pages fit (2–9 ms). **Rendered 404s and
  shop routes measured 8–72 ms.** They did not fail on staging, but the
  documented result of exceeding the limit is error 1102, so broken links and
  bots probing URLs are at risk.
- Custom CPU limits cannot be configured on Free (verified: error 100328).

### Workers Paid (current plan since 2026-12-05, US$5/month minimum)

10 million requests and 30 million CPU-ms included per month; then US$0.30 per
million requests and US$0.02 per million CPU-ms. No daily request cap. Model:
12 Worker requests and about 2.5 ms CPU per page view.

| Scenario | Page views/month | Worker requests | CPU-ms | Cost |
|---|---|---|---|---|
| Low | 15,000 (500/day) | 0.18 M | 0.45 M | US$5.00 |
| Moderate | 300,000 (10,000/day) | 3.6 M | 9 M | US$5.00 |
| Moderate + one 200,000-view spike day | 500,000 | 6 M | 15 M | US$5.00 |
| High | 1,000,000 | 12 M | 30 M | ≈ US$5.60 |
| Very high | 3,000,000 | 36 M | 90 M | ≈ US$14.00 |

Compared with Vercel Pro at US$20/month per member.

Usage controls are account-wide. The account also hosts `ozzy-office`
(workers.dev) and `petri-exe` (petriexe.com); every Worker in the account shares the
included usage, the budget alerts and the Workers spending limit below.
`ozzy-office`'s usage counts towards them, and a limit reached because of
either project stops both.

### CPU limit (both Workers)

`cloudflare.config.ts` sets `limits: { cpuMs: 300 }` on both Workers. It is a
per-Worker setting: it does not affect `ozzy-office`.

- The slowest requests measured on staging were rendered 404s and shop routes
  (8–72 ms); pages are 2–9 ms. 300 ms is about 4× the worst case, leaving
  room for cold isolates, slower machines and pages that grow, so real
  visitors should never hit it.
- 100 ms would leave only 1.4× headroom over the measured 72 ms: an
  unusually slow 404 could fail with error 1102 for a real visitor.
- Without a limit, Paid allows 30 s per request. The cap bounds the cost of a
  bug or of bots hammering rendered 404s: at 300 ms, a million such requests
  cost at most about US$6 in CPU, against US$600 at 30 s.
- Review after two weeks of production traffic (Workers → look-palette →
  Metrics → CPU time). If the 99.9th percentile stays below 50 ms, 200 ms is
  reasonable; never set it below 3× the observed maximum.
- Workers Free rejects any CPU limit (error 100328), so a deploy of either
  Worker fails if the account is ever back on Free. That is intended: the
  first staging deploy after this change also proves the account is on Paid.
- Startup is a separate, fixed 1 s limit (error 10021), unaffected by this.
- **Measured in production on cutover day (2026-12-06, about 4,000 requests,
  including test runs):** median 4.8 ms, p99 65 ms, p99.9 164 ms, maximum
  173 ms, 0 errors. That is under 2× headroom, short of the 3× rule above. A
  follow-up should raise the limit (for example to 500 ms) after checking
  real-traffic metrics.

### Spending limit (account-wide)

The owner configured spending controls on 2026-12-05 (dashboard). Their
values are not recorded here, and the deploy credentials cannot read billing
settings, so check them in the dashboard: Billing → Spend Management →
Workers (https://developers.cloudflare.com/billing/manage/spend-management/).
Changes need the owner's approval.

- It covers Worker requests and CPU time after the included usage, for **every
  Worker in the account**. It cannot be set per Worker. It excludes the
  US$5 subscription and other products (KV, R2, Durable Objects have their
  own).
- When reached, Cloudflare rejects new invocations of **all** Workers:
  visitors get error 1103, until the next billing period or until the limit
  is raised or removed. Static assets served without the Worker keep working,
  but every page goes through the Worker, so lookpalette.com would be down.
  `ozzy-office` would stop too. Usage can overshoot the threshold slightly.
- A limit is a trade-off between a bounded bill and availability. With the CPU
  cap above, the realistic worst case is small (see the table). If a limit is
  set, keep it well above expected usage (for example US$50 of usage, about
  5× the "very high" scenario) so only abuse can reach it, and add an email
  recipient (dashboard-created limits have none by default; the policy then
  emails at 80% and 100%).
- If the site returns error 1103, the limit was reached: raise or turn off
  the limit in Spend Management, or roll back to Vercel (runbook).

### Billing alerts (informational, never block)

Budget alerts: Manage Account → Billing → Billable Usage → Create budget
alert (https://developers.cloudflare.com/billing/manage/budget-alerts/).
They cover account-wide usage-based spend and only send email. Recommended:
US$1 (any usage beyond the included amounts), US$10 and US$25.

### Observability (logs and traces)

Since 1 December 2026, Workers Logs and Traces are billed under Cloudflare
Observability pricing (https://developers.cloudflare.com/observability/pricing/),
one allowance per account:

| | Included | Beyond |
|---|---|---|
| Free | 0.5 GB ingested per day, 7-day retention | ingestion stops until 00:00 UTC |
| Paid | 50 GB ingested and 10 GB-month stored per billing cycle | US$0.25/GB ingested, US$0.10/GB-month |

Checked through the API on 2026-12-05 (read-only):

| Worker | Logs | Invocation logs | Traces | Logpush | Tail consumers |
|---|---|---|---|---|---|
| `look-palette-staging` | on | off | off | off | none |
| `look-palette` (config) | on | off | off | off | none |
| `ozzy-office` | not configured (off) | – | – | off | none |

The observability allowance is account-wide, so `ozzy-office` would share it
if its logs were turned on. Only `console`
output is logged, and the app logs only Convex failures, so normal usage is a
few KB a day. Each Worker version keeps these settings from the config;
enabling traces or invocation logs in the dashboard would be overwritten on
the next deploy.

**Query strings (T14.6 C1, owner decision O13):** both Workers set
`observability.redactQueryString: true` in `cloudflare.config.ts` (written to
the deployed config as `redact_query_string`), so UTM tags, `?from=` and
`?mode=` are removed from request URLs in log and trace metadata. It is in
the repository because dashboard edits are overwritten by the next deploy.
`tests/cloudflare-environment.test.ts` asserts it for both targets. It only
takes effect when a Worker is deployed. On staging (2026-12-14) a live
`wrangler tail` showed request URLs without their query strings; the stored
Workers Logs view (dashboard) was not checked by the agent, whose token
cannot read it. The app's own log lines never include
URLs, form fields or request bodies, and error messages pass through
`redactForLog` (emails and token-like strings removed) before logging.

Not used, and not to be enabled without a decision: Logpush (Workers Trace
Events, US$0.05 per million beyond 10 million), Tail Workers, Workers Builds
(deploys run in GitHub Actions; connecting Builds as well would build twice)
and Workers Caching (bills cache hits, including static assets).

Workers Builds connections and account Logpush jobs could not be read with
the credentials available to the agent; the owner checks them in the
dashboard (runbook Phase 0).

## Security headers (T14.6)

Values live in `worker/security-headers.mjs`, the single source for both
places they are sent:

| Response | Added by | Headers |
|---|---|---|
| Pages, API answers, 404s, redirects, errors | the Worker (`worker/response-policy.ts`) | `x-content-type-options: nosniff`, `referrer-policy: strict-origin-when-cross-origin`, `x-frame-options: DENY`, `permissions-policy` (camera, microphone, geolocation, payment, USB and Topics off) |
| Static files (`/_next/static/*`, `public/`) | the assets' `_headers` file, which `scripts/cloudflare-build.mjs` appends after vinext's own caching rule | the same four |

Cloudflare applies `_headers` only to assets served without the Worker and
never to Worker responses, which is why both are needed.

**Content-Security-Policy:** production sends **none** (enforced or
report-only); enforcing one needs separate approval. Staging (any Worker
whose `LOOK_PALETTE_ENV` is not `production`) sends
`Content-Security-Policy-Report-Only` with a same-origin policy
(`'unsafe-inline'` scripts, because prerendered pages cannot carry nonces).
There is no report endpoint; `e2e/csp.spec.ts` collects violations in the
browser (docs/TESTING.md). Before enforcing it, these must be allow-listed
when they launch: consent-gated Cloudflare Web Analytics (`script-src`
`static.cloudflareinsights.com`, `connect-src` `cloudflareinsights.com`), retailer product images and links for shopping,
and anything the newsletter pages load from Brevo (today: none, the API is
called from the server).

The smoke test checks all of this on Cloudflare targets with
`SMOKE_EXPECT_SECURITY_HEADERS=true` (CI's Worker jobs, staging and
production deploys).

## Network Error Logging (T14.6 C7)

**Status (2026-12-14): off for lookpalette.com.** The owner disabled NEL in
the dashboard on 2026-12-14 (owner-confirmed; the zone setting is not
readable with the agent's token, whose permissions are not to be expanded).
From about 00:30 UTC production sent no `nel` or `report-to` header on any
URL checked (pages, API, 404, cached static files, both redirects). Staging
on `workers.dev` still does: that is Cloudflare's zone. Production smoke
runs check this (`SMOKE_EXPECT_NO_NEL`). Browsers that stored the old policy
may send failure reports until it expires (at most 7 days, so by about
2026-12-21); the Privacy Policy says so. Record of the investigation:

The owner first turned NEL off on 2026-12-11 (decision O14), but
lookpalette.com still sent
`nel: {"report_to":"cf-nel","success_fraction":0.0,"max_age":604800}` and a
`report-to` header pointing at `a.nel.cloudflare.com`.

Evidence:

- Present on pages, the quiz, a 404, the `www` → apex redirect and a cached
  static file (`cf-cache-status: HIT`). The static file never runs the
  Worker, and the app sets neither header, so Cloudflare's edge adds them.
- The staging Worker on `workers.dev` sends the same headers, but so does a
  `workers.dev` Worker on an unrelated Cloudflare account. `workers.dev` is
  Cloudflare's own zone, so staging says nothing about this account's or
  zone's setting. It is **not** evidence of an account-wide setting.
- Cloudflare's documentation describes NEL as a **per-zone** setting (a
  dashboard toggle, or `PATCH /zones/{zone_id}/settings/nel`), plus a
  product-level opt-out that only Cloudflare support can apply (the
  `nel___enable` feature flag, which zone administrators cannot reverse).
  It does not document a propagation delay or whether a `max_age: 0` policy
  is sent when NEL is turned off.
- The agent's credentials cannot read zone settings (authentication error),
  so the zone setting itself is unverified.

**Owner dashboard checks** (decision D9: screenshots, no new API token;
change nothing else):

1. **NEL.** Select the **lookpalette.com** zone (not the account home) and
   open the "Network Error Logging" toggle. Cloudflare's documentation says
   only that it is a zone "dashboard toggle" and does not give its menu
   location. It has historically been on the zone's **Network** page
   (unverified for the current dashboard); the dashboard search (⌘K)
   should find it by name. Screenshot the
   toggle with the zone name visible. If there is a second zone or a
   similarly named setting elsewhere, screenshot that too.
2. **Web Analytics (C6).** Account home → **Web Analytics**
   (https://dash.cloudflare.com/?to=/:account/web-analytics) → the
   lookpalette.com card → **Manage site** → automatic setup. Cloudflare's
   options are "Enable, excluding visitor data in the EU", "Enable with JS
   Snippet installation" and **Disable**. Screenshot the current value;
   then, as approved for C6, choose **Disable**.
3. **Configuration Rule (V1, keep).** Zone → Rules → Configuration Rules:
   the rule for all incoming requests should show **Disable Real User
   Monitoring (RUM)** and **Disable Zaraz** on. Cloudflare notes that
   Configuration Rules take precedence over Web Analytics settings, so this
   rule stays even after step 2.

Leave Bot Fight Mode, managed rules, DDoS protection, Browser Integrity
Check and infrastructure metrics as they are.

Next steps after the screenshot: if the zone setting shows NEL off while
the headers persist, ask Cloudflare support (or request the `nel___enable` opt-out).
Once the headers are gone, set `SMOKE_EXPECT_NO_NEL=true` for production
smoke runs, and remove the Privacy Policy's NEL sentence only after that,
optionally after the 7-day `max_age` of stored policies.

## CI and deployments

| Workflow | Trigger | Secrets | What it does |
|---|---|---|---|
| `ci.yml` job `ci` (unchanged) | every PR and push to main | none | lint, types, unit, Next.js build, smoke, Playwright |
| `ci.yml` job `cloudflare` (new) | every PR and push to main | none | guarded production and staging builds, smoke both in workerd (forms must fail closed), Playwright (incl. preview shop) against the staging build |
| `cloudflare-staging.yml` | manual; push to main only if variable `CLOUDFLARE_STAGING_AUTO_DEPLOY=true` | `cloudflare-staging` environment | build, deploy `look-palette-staging`, smoke |
| `cloudflare-production.yml` | manual, on main, typed confirmation, owner approval | `cloudflare-production` environment | build, deploy `look-palette` (CPU limit 300 ms), then if a URL is set: wait until it serves this build (`scripts/wait-for-deploy.mjs`), smoke |

Pull requests never run a workflow with a deployment token. Vercel's Git
integration stays as it is. Branch protection on main requires both `ci` and
`cloudflare` (strict off, admins included, linear history, conversations
resolved, no force pushes or deletions).

### GitHub environments (configured 2026-12-05)

The repository is public, so environment protection rules (required
reviewers, branch policies) are available on GitHub Free.

| Environment | Deployment branches | Protection | Variables | Secrets (owner adds) |
|---|---|---|---|---|
| `cloudflare-staging` | `main` only | none | `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_STAGING_URL` | `CLOUDFLARE_API_TOKEN` (staging token) |
| `cloudflare-production` | `main` only | required reviewer `auryn1987`, self-review allowed (single maintainer), administrators cannot bypass | `CLOUDFLARE_ACCOUNT_ID`; `CLOUDFLARE_PRODUCTION_URL` after cutover | `CLOUDFLARE_API_TOKEN` (production token); `CONVEX_PROD_URL` for the first deploy only |

A production deploy needs three separate acts: running the workflow from
main, typing `deploy production`, and approving the paused job (Actions →
the run → Review deployments → `cloudflare-production` → Approve and
deploy). Until a deploy token is stored in the environment, the workflow
cannot deploy at all.

If required reviewers ever become unavailable (for example, the repository
is made private on GitHub Free), do not store the production token in
GitHub. Deploy production by hand instead, from a clean checkout of main on
the owner's machine: `LOOK_PALETTE_ENV=production npm run build:cloudflare`
then `npx cf deploy --prebuilt` with the token in `CLOUDFLARE_API_TOKEN` for
that command only.

### API tokens (owner creates)

Cloudflare's per-Worker roles
(https://developers.cloudflare.com/workers/authorization/workers/) let a token
act on a single Worker. Each Look Palette token is an **account-owned token**
(a service credential that does not depend on a person's login) with the
**Editor** role on **one** Worker:

| Token | Resource | Role | Can | Cannot |
|---|---|---|---|---|
| `look-palette-github-staging` | Worker `look-palette-staging` | Editor | deploy versions, settings, secrets of that Worker | create or delete Workers; touch `look-palette`, `ozzy-office` or any other Worker; DNS, zones, routes, custom domains, billing, members |
| `look-palette-github-production` | Worker `look-palette` | Editor | the same, for `look-palette` only | the same, for every other Worker |

- Per-Worker access can only be granted on a Worker that already exists, and
  Editor cannot create Workers (that needs product-level Admin). So the
  production Worker is created once by the owner in the dashboard, then
  replaced by the first deploy (runbook Phase 0).
- No Zone permissions (Workers Routes, DNS) are given: lookpalette.com is
  attached by the owner in the dashboard at cutover, never by CI.
- Not stated by Cloudflare, so proved by the first staging run: that Editor
  covers the static-assets upload session, and that the deploy needs no
  account-level read (the CLI may read the account's workers.dev subdomain
  for staging). If the staging deploy fails with an authorization error, add
  only the permission it names, and record it here; never fall back to the
  account-wide "Edit Cloudflare Workers" template.
- Two layers keep a deploy on its own Worker: the workflow refuses a build
  whose output is not exactly its Worker (`scripts/check-worker-target.mjs`),
  and the token cannot act on any other Worker.
- Tokens expire after about a year (set at creation). Rotate by creating a
  new token, replacing the environment secret, running the staging workflow,
  then deleting the old token.
- Tokens go straight from the Cloudflare dashboard into the GitHub
  environment secret. Never into chat, files, terminals or tickets.

Exact creation steps are in `docs/CLOUDFLARE-DNS-RUNBOOK.md`, Phase 0.

### Rollback (Cloudflare)

- Dashboard → Workers → the Worker → Deployments → pick the previous version
  → Rollback. Instant; secrets are kept.
- To return traffic to Vercel, see the runbook.

## Beta risk (vinext)

- vinext 1.4.7 and `@cloudflare/vite-plugin` 2.0.0-rc.9 / `cf` 1.0.0-rc.7 are
  pinned exactly. vinext is a reimplementation of the Next.js API, not
  Next.js itself, and is described by Cloudflare as beta.
- Found and fixed during this migration: hydration order (quiz exits), header
  caching, client-IP header, comma in a font file name.
- Every upgrade of vinext, the Vite plugin or `cf` must pass the `cloudflare`
  CI job and a staging run of `E2E_BASE_URL=<staging> npm run test:e2e`.
- The alternative is OpenNext (`@opennextjs/cloudflare`), which runs Next.js's
  own build output and is the more mature option. It was not needed: vinext
  had no blocking incompatibility.
