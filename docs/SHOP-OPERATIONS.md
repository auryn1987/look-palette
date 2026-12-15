# Shop operations: monitoring, kill switch and rollback

Status: draft (T15.4 step G, 2026-12-15). Applies to live staging now and to
production only after a separately approved launch. Limits and their
mechanics are in `SHOP-ARCHITECTURE.md` §5.3.

## Controls, fastest first

| Control | Where | Effect | Time to act |
| --- | --- | --- | --- |
| **Kill switch** | `npx convex env remove SHOP_PROVIDER_ENABLED` (or any value other than `true`) on the environment's Convex deployment | Every provider request is refused; season pages show no products, product pages 404. Pages still load. | Seconds |
| **Lower a limit** | `SHOP_DAILY_REQUEST_LIMIT` / `SHOP_MONTHLY_CREDIT_LIMIT` on Convex | Refuses requests beyond the new limit (an invalid value refuses all) | Seconds |
| **Remove a merchant** | PR removing it from `approvedMerchantIds` | Its offers disappear on the next request (nothing is cached) | One deploy |
| **Turn the shop off** | Unset `SHOP_LIVE_PROVIDER` (live staging), or deploy without the shop flag | `/shop` returns to fixtures or 404 | One secret change or deploy |
| **Roll back** | Previous Worker version (`CLOUDFLARE.md`, "Rollback (Cloudflare)"; secrets are kept) | Previous code and its routing | Minutes |

The daily request counter resets at 00:00 UTC (11:00 AEDT in summer,
10:00 AEST in winter). A limit meant as a total across several days, like
a test allowance, must be lowered to what remains before each reset.

## What to watch

- **Usage:** `providerUsage:status` (Convex) shows today's requests and
  this month's credits against the limits, whether the switch is on, and
  any `Retry-After` pause.
- **Channel3 dashboard:** account-wide usage and billing, which our
  counters can't see (§5.3). Check it weekly, and the same day after any
  unusual spike.
- **Worker errors:** Cloudflare Workers logs for the shop routes: provider
  timeouts, 429s, and refusals.
- **Empty seasons:** a season page with products in the catalogue but none
  shown means offers are failing (sold out, unapproved merchant, refused
  request, provider error). Spot-check monthly with the merchant review.

**Alerts: required before commercial activation** (owner decision
2026-12-15). Proportionate design, to build in T17: a Convex scheduled
function every 15 minutes reads `providerUsage:status` and emails the owner
once per window when daily requests or monthly credits pass 80% and 100% of
their limits, when a `Retry-After` pause starts, and when the kill switch
changes. Counts only; no visitor or provider data in the email.

## When something goes wrong

1. **Unexpected usage or a billing warning:** kill switch first, then
   investigate. Turn back on only when the cause is understood.
2. **Wrong product, colour or price reported:** remove the colourway's
   approval (curation) or the merchant (policy); answer the reporter.
3. **Provider outage:** nothing to do; pages show no products and recover
   when the provider does. Consider the kill switch if errors persist for
   hours, to stop futile requests.
4. **Bad deploy:** roll back the Worker.

Record each incident in `HANDOVER.md` with the date, cause and action.
