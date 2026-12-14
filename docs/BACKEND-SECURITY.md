# Convex mutation security

Status (T14.6, 2026-12-14): PR A (website routes) is **in production**
(`d7e0a85`). PR B (Convex authentication, persistent rate limits, newsletter
backend gate) is **implemented, not deployed**: it needs a dev Convex deploy
and staging check, then a production Convex release, secrets and a Worker
release, each separately approved, and finally enforcement after the
20 December Vercel review. T14.6 is not closed until production
authentication is enforced and verified.

## T14.6 PR A: what changed at the website routes

`/api/subscribe` and `/api/contact` (shared rules in `convex/formModel.ts`):

- **Uniform waitlist answer.** New and already-listed addresses get the same
  status (200), body and message ("You're on the early access list."). The
  response no longer contains `alreadySubscribed`. Every Convex call is
  padded to at least 600 ms. The floor hides differences inside it (tested
  with a 150 ms gap) but **does not remove timing differences**: network or
  Convex latency above the floor still varies, and a determined client could
  average many requests. The rate limit bounds how many it can make.
- **Requests.** JSON content type and same-origin `Origin` (when present)
  required; body capped (2 KB waitlist, 8 KB contact); unknown fields and
  non-string values rejected with "Invalid request."; email trimmed,
  lower-cased, at most 254 characters, no control characters; contact names
  at most 50 characters with no line breaks, message 10–1,000 characters.
- **Fixed sources.** `source` is stored as `home`, `footer`,
  `seasonal-analysis-footer` or, for anything else, `other`. Campaign tags
  (UTM) longer than 100 characters or containing unusual characters are
  dropped, never a reason to reject the signup.
- **Errors.** A rejection from Convex returns "Invalid request." (Convex's
  own text is never passed on). Unexpected failures return a generic 500
  message; the log line keeps the label, error name, Convex host and
  environment, with messages passed through `redactForLog`.
- **Rate limits** stayed in memory per Worker isolate (central values in
  `FORM_RATE_LIMITS`); PR B moves them to Convex (below).

**Residual exposure until PR B is in production (accepted for the
migration):** the two Convex mutations are still public and
unauthenticated. Anyone with the deployment URL can call
`waitlist:subscribe` directly, and its result still says whether an address
was already listed (`alreadySubscribed`), and can write rows without any
rate limit. PR A closes enumeration only through the website.

**Conversion events.** The waitlist form no longer sends the GA4
`early_access_signup` or Meta `Lead` event (analytics are suspended, so
nothing was being sent). With a uniform response the browser cannot tell a
new signup from a repeat, so a browser-side event would count duplicates as
conversions. If analytics are restored (docs/PRIVACY-REVIEW.md §6) and a
signup conversion is wanted, it must be decided on the server (for example
from the Convex result in PR B) without revealing it in the response, and
this section updated.

## T14.6 PR B: Convex authentication and persistent limits

### Server-to-server authentication (`convex/serverAuth.ts`)

Public Convex functions are the only kind `ConvexHttpClient` can call
(internal functions are not exposed, and admin keys are deployment
credentials, not application credentials), so each public function checks a
per-deployment secret passed as an argument.

| Convex environment variable | Meaning |
|---|---|
| `CONVEX_SERVER_SECRET` | The secret (≥ 32 characters, constant-time comparison). Without it every check fails closed |
| `CONVEX_SERVER_SECRET_PREVIOUS` | Optional; also accepted during a rotation, then unset |
| `FORM_AUTH_REQUIRED` | **Temporary rollout switch** for the two form mutations: `"true"` requires the secret and a client key. Any other value or unset: calls without a secret are still accepted (see residual exposure below). A wrong secret is always rejected |
| `NEWSLETTER_BACKEND_ENABLED` | `"true"` allows the 13 newsletter functions. Checked after the secret and independently of it: holding the secret does not open them. While off they throw `ConvexError({ code: "newsletter-disabled" })` before reading or writing anything; the website answers 503 |

The newsletter functions, the 11 shop catalogue functions (`convex/shop.ts`,
T15.4, authentication tested in `tests/shop-store-convex.test.ts`) and the 3
provider usage functions (`convex/providerUsage.ts`, `tests/shop-usage.test.ts`)
always require the secret. Every public function
is listed in `tests/forms-convex.test.ts`, which fails if a new one is added
without being added to the authentication tests.

The Worker sends `CONVEX_SERVER_SECRET` (a Worker secret, the same value as
its Convex deployment's) only from the server; it never reaches the browser,
a URL or a log line (tested). Each environment has its own value, so the
staging secret is rejected by production.

### Client keys (pseudonymous, separate secret)

The per-client limit is keyed by `clientKey`: an HMAC-SHA-256 of the client
IP (IPv6 by its /64 prefix) computed in the Worker with
`RATE_LIMIT_KEY_SECRET`, a **second Worker-only secret**, never set on Convex.
So the database that stores the keys does not hold the key that made them,
and a leaked server secret does not let anyone test guessed IPs against the
stored keys. The key is **pseudonymous, not anonymous**: whoever holds
`RATE_LIMIT_KEY_SECRET` can test a guessed IP. Rotating it resets every
per-client window.

The IP comes only from the platform's own header (Cloudflare
`cf-connecting-ip`, Vercel `x-forwarded-for`), never from another header a
client could set (`src/lib/client-ip.ts`). Requests without one share the
key for "unknown": one bucket with the normal per-client limit (tested).

### Rate limits (`convex/rateLimits.ts`, values in `FORM_RATE_LIMITS`)

| Form | Per client | Overall |
|---|---|---|
| Waitlist | 5 per 15 minutes | 200 per hour |
| Contact | 3 per 15 minutes | 50 per hour |

- Fixed-window counters in the `rateLimits` table, shared by every Worker
  instance and caller. Convex mutations are serialisable, so concurrent
  requests cannot both take the last slot (tested).
- The per-client limit is checked first; a blocked client does not use up
  the overall allowance.
- **Invalid calls count.** The mutation counts, then validates
  (`convex/formModel.ts`, the same rules as the route) and returns
  `{ outcome: "invalid" }` instead of throwing, because a thrown error would
  undo the count. Requests the website route rejects never reach Convex and
  write nothing, so they are not counted.
- A limit hit returns `{ outcome: "rate-limited" }`; the route answers 429.
- Calls without a client key (only possible while `FORM_AUTH_REQUIRED` is
  off: the pre-PR B Worker, the Vercel rollback site) get the overall limit
  only.
- **Deliberate exhaustion of the overall limit.** Someone with many IP
  addresses (40+ for the waitlist, 17+ for contact, at the per-client limit)
  can use up the hourly allowance, so real visitors get "Too many requests"
  until the window ends. Nothing is stored or exposed. **Recovery:** automatic
  within an hour; sooner by deleting the `waitlist:global` or
  `contact:global` row in the Convex dashboard. Raising the limits is a code
  change in `FORM_RATE_LIMITS` and a Convex deploy. Cloudflare's own
  protections still apply in front of the Worker.

### Uniform results and duplicates

- `waitlist:subscribe` returns `{ outcome: "accepted" }` for new and
  already-listed addresses (direct-call enumeration closed); one row per
  address, also under concurrent calls.
- `contact:submit` stores an identical email and message only once in 10
  minutes; the repeat is answered the same. The fingerprint is a SHA-256 of
  email and message, kept as a `rateLimits` key (`contact:message:<hash>`).

### Retention

Rows in `rateLimits` (client keys, contact fingerprints, overall counters)
are deleted by the hourly cron (`convex/crons.ts` → `rateLimits:purgeExpired`)
once their window started more than 2 hours ago, so a key is gone within
about 3 hours of its last use. The purge continues in further batches if
more than 500 rows are due. No raw IP is stored (tested). This job deletes
only expired `rateLimits` rows.

### Residual exposure while `FORM_AUTH_REQUIRED` is off

After PR B is deployed, and until enforcement: anyone with the deployment
URL can still call the two form mutations **without** a secret. Such calls
get uniform results (no enumeration), validation and the overall hourly
limits, but no per-client limit, so one caller can use up the overall
allowance (recovery above). Enforcement (step 5 below) ends this.

### Rollout (each step separately approved)

Steps 1–4 done (production 2026-12-14, Worker `bf885323` from `d8e30de`);
step 5 waits for the 20 December Vercel review.

Convex rejects unknown arguments, and the new Worker code sends new ones,
so **Convex always goes first**.

1. **Dev Convex** (`woozy-starling-17`): deploy PR B. It already has
   `CONVEX_SERVER_SECRET`; `NEWSLETTER_BACKEND_ENABLED` stays unset.
2. **Staging Worker**: set `CONVEX_SERVER_SECRET` (dev value) and a new
   `RATE_LIMIT_KEY_SECRET`; deploy. Verify forms, 429s, duplicate handling,
   newsletter 503, then set `FORM_AUTH_REQUIRED=true` on dev Convex and
   verify a direct unauthenticated call fails while the forms still work.
3. **Production Convex** (`proper-albatross-541`): set a new
   `CONVEX_SERVER_SECRET`; deploy PR B (scope in
   `docs/legal-review/T14.6-PROPOSED-SCOPE.md`). The live Worker
   (`d7e0a85`) keeps working: it sends no secret, results it ignores.
4. **Production Worker**: set `CONVEX_SERVER_SECRET` and a new
   `RATE_LIMIT_KEY_SECRET`; deploy PR B (publishes the §3.3 amendment).
5. **Enforce**: `FORM_AUTH_REQUIRED=true` on production Convex, after the
   20 December Vercel review (owner decision D3). Verify every public
   mutation rejects missing and wrong secrets.

The Vercel rollback site builds `main` but has neither secret (no secret
on Vercel, D3). It keeps working until step 5, with the overall limits
only; after step 5 its forms are refused ("Invalid request.", nothing
stored). Rolling back to it after step 5 means unsetting
`FORM_AUTH_REQUIRED` first.

**Rollback:** enforcement: unset `FORM_AUTH_REQUIRED` (immediate). Worker:
previous version; the pre-PR B Worker works with the PR B Convex functions
(no secret, no client key; tested). Convex: redeploy the previously deployed
functions from a clean checkout (for production, the pre-T13 function set,
not the previous `main` commit; see the T14.6 scope document, "PR B
production release"), but **only after rolling the Worker back**: the pre-PR B functions reject the new
`serverSecret` and `clientKey` arguments. The PR B route code itself
tolerates pre-PR B results when it sends neither (the Vercel case; tested).

## Original proposal (2026-12)

Kept for the record; superseded by the PR B section above where they
differ (no rate-limiter component; the existing `rateLimits` table is
reused; the client key uses a separate secret).

The newsletter functions (`convex/newsletter.ts`, T13, not deployed) already
follow this design: every one requires `CONVEX_SERVER_SECRET` and fails
closed, and rate limits live in Convex (`rateLimits`). See docs/NEWSLETTER.md.

## Exposure before T14.6

| Function | Type | Called by | Protection |
|---|---|---|---|
| `waitlist:subscribe` | public `mutation` | `POST /api/subscribe` | Email format, field lengths, dedupe by email |
| `contact:submit` | public `mutation` | `POST /api/contact` | Email format, field lengths |

- Public Convex functions can be called by **anyone who knows the deployment
  URL**, with any HTTP client, without going through the Next.js routes. The
  URL is not a secret: it is not in the client bundle today, but Convex treats
  deployment URLs as public identifiers.
- A direct caller skips the Next.js rate limit. It can insert unlimited
  `contactMessages` rows and waitlist rows with any `source` or UTM values.
- The Next.js rate limit is an in-memory `Map` per serverless instance. It
  resets on cold starts and isn't shared between instances, so it gives little
  protection even for requests that do go through Next.js.
- `waitlist:subscribe` reports whether an email is already on the list (via
  `alreadySubscribed` and the response message), which allows checking whether
  a given address has signed up.
- There are no public queries, so no data can be read back through the API.

## Constraint

`internalMutation` functions **cannot** be called from `ConvexHttpClient`.
Internal functions are not exposed over the public API. Admin-key access is a
deployment credential for the CLI and dashboard, not a supported way for an
application server to authenticate. The design below uses only supported,
documented mechanisms.

## Proposed design

### 1. Shared server secret, checked inside Convex

- Generate a random secret **per Convex deployment** (production and
  `woozy-starling-17` get different values) and store it as a Convex
  environment variable, `CONVEX_SERVER_SECRET`
  (`npx convex env set ... --deployment ...`).
- Store the matching value in Vercel as `CONVEX_SERVER_SECRET`, with the
  production value scoped to Production and the dev value scoped to Preview.
- Both mutations take a `serverSecret: v.string()` argument. A shared helper
  compares it with `process.env.CONVEX_SERVER_SECRET` in constant time and
  throws if the variable is missing or the value doesn't match (fail closed).
- `runMutation` in `src/lib/convex-server.ts` adds the secret on the server.
  It never reaches the browser.

This also hardens environment isolation. Even if a preview were
misconfigured with the production URL, the production deployment would reject
its writes, because the preview only holds the dev secret.

An equivalent alternative is a Convex **HTTP action** (`convex/http.ts`) that
checks an `Authorization: Bearer` header and calls an `internalMutation` with
`ctx.runMutation`. It is also supported, but needs more code and a second URL
(`*.convex.site`). The argument-based approach keeps the current
`ConvexHttpClient` call path.

### 2. Persistent rate limiting in Convex

Use the official `@convex-dev/rate-limiter` component. Its state lives in Convex,
so it is shared by every serverless instance and every caller.

- **Per client:** the Next.js route sends a `clientKey`, a salted SHA-256 of the
  caller's IP (raw IPs are never stored). Proposed limits: subscribe 5 per 15
  minutes; contact 3 per 15 minutes.
- **Global caps:** subscribe 200 per hour; contact 50 per hour. These bound the
  worst case even if the secret leaks.
- When a limit is hit, the mutation throws a `ConvexError`, which the route
  returns as a 429.
- Remove the in-memory `Map` limiter from the Next.js routes.

### 3. Smaller fixes

- Return the same success message whether or not the email was already
  subscribed. Fire analytics events from the server-side result only.
- Return generic messages for 500 errors and log the detail server-side.
- Accept `source` only from a fixed allow-list.

## Rollout order

Convex rejects unknown arguments, so the change has to be staged:

1. Deploy Convex with `serverSecret: v.optional(v.string())` and the rate
   limiter, checking the secret only when it's provided. Set
   `CONVEX_SERVER_SECRET` on both Convex deployments.
2. Add `CONVEX_SERVER_SECRET` to Vercel (per environment) and deploy Next.js
   code that always sends it. Verify on preview, then production.
3. Deploy Convex with `serverSecret: v.string()` (required) and strict
   checking. Unauthenticated direct calls now fail.

Each step can be rolled back on its own, and the existing frontend works at
every stage.

## Tests to add with the implementation

- Convex function tests (`convex-test`): missing secret, wrong secret,
  correct secret, and rate-limit exhaustion for both mutations.
- Route tests: the secret is attached server-side, and 429 is passed through.
- Preview check: a direct `ConvexHttpClient` call without the secret is
  rejected by `woozy-starling-17`.
