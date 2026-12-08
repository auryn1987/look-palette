# Convex mutation security: review and proposal

Status: **proposal, not implemented for the waitlist and contact form.**
Implementing it requires a production Convex release and production
environment changes, which need approval.

The newsletter functions (`convex/newsletter.ts`, T13, not deployed) already
follow this design: every one requires `CONVEX_SERVER_SECRET` and fails
closed, and rate limits live in Convex (`rateLimits`). See docs/NEWSLETTER.md.

## Current exposure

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
