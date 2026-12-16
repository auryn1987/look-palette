# Newsletter and subscriber foundation (T13)

Status: **T13 complete (2026-12-10); newsletter not launched.** Commercial
newsletter activation is deferred until every requirement in §11 is met and
the owner approves it.

- Merged: PR #24, squash commit `fabbe52`.
- In production since 2026-12-10 02:22 UTC: Cloudflare Worker version
  `2c4b91b9-a032-4f18-b51d-f1373a347945` (tag `fabbe52`).
- Disabled: `newsletterLaunched = false` in `src/lib/newsletter/access.ts`.
  Every newsletter page and API route returns 404 in production (GET on the
  POST-only API paths returns 405, like the site's other POST-only routes);
  guides, results and the sitemap show nothing.
- Production Convex has no newsletter schema or functions and no
  `CONVEX_SERVER_SECRET`. The production Worker has no Brevo credentials and
  no Cron Trigger.
- The shared Brevo account holds the authenticated domain, the sender, the
  attributes and the test resources (§9). The staging integration test is
  complete (§6); its test webhook and API key are deleted and revoked.
- Previews and local builds use a mock provider that never sends email.

Principle: Look Palette owns the relationship with each subscriber. The email
provider delivers campaigns and enforces unsubscribes. Look Palette keeps its
own subscriber, consent and preference records, keyed by its own id, so the
website, newsletter and a future app share one identity, and the provider can
be replaced.

## 1. Provider recommendation: Brevo (with conditions)

Checked 2026-12-09 from the vendors' own pages where they could be read.
"Unverified" items must be confirmed in the dashboard before go-live.

| | Brevo | MailerLite |
|---|---|---|
| Free plan | 300 emails/day; contacts up to 100,000 (help centre); "Sent with Brevo" branding; one account per company (Free, Starter, Standard) | 250 subscribers, 2,500 emails/month; MailerLite logo |
| Cheapest paid | Starter from about US$9/month (volume-based; third-party sources disagree on tiers, **unverified on brevo.com**, which renders prices client-side). Branding removal is a paid add-on | Comfort "starting $12/month" (mailerlite.com/pricing) |
| API | v3 REST, available on Free | Free is "Limited"; full API on Comfort |
| Double opt-in by API | Yes: `POST /v3/contacts/doubleOptinConfirmation` (email, list, template, redirect URL, attributes) | Account-level setting; new API subscribers become `unconfirmed` |
| 12-season segmentation | Contact attribute `SEASON` + segments or lists | Custom field + segments/groups |
| Conditional content | Brevo Template Language `{% if contact.SEASON == "…" %}` and drag-and-drop "content visibility" (help centre; plan availability **unverified**) | Dynamic content on Comfort+ only |
| Preference centre | Profile/update forms exist; plan availability **unverified**. Not needed: Look Palette hosts its own preferences page | Comfort+ |
| Suppression | Unsubscribe sets `emailBlacklisted`; Brevo says re-subscribing someone who asked to be blocklisted is illegal and may suspend the account | `resubscribe: true` required to reactivate; `PUT` cannot reactivate (strong protection) |
| Webhook authenticity | **No payload signature.** Bearer token, URL credentials, custom headers, IP allow-list | HMAC-SHA256 `Signature` header |
| Sender authentication | `brevo-code` TXT + DKIM (2 CNAMEs or 1 TXT) + DMARC; all required | DKIM/SPF (records **unverified**) |
| Data location | **Unverified** (Brevo is a French company; check its DPA) | **Unverified** |

**Why Brevo:** the free plan covers development and a first list without
per-subscriber limits; double opt-in, attributes and conditional content are
all available through the API on Free; one campaign with `SEASON` conditions
serves all 12 seasons plus "unknown" without 13 separate sends.

**Limitations and how the design handles them:**

- *Unsigned webhooks.* Treated as hints only: the server re-reads each contact
  from the Brevo API (authenticated with our key) before recording anything,
  so a forged, replayed or out-of-order webhook cannot subscribe anyone or undo
  an opt-out. The webhook also requires a per-environment bearer token.
- *300 emails/day on Free.* One issue to more than ~300 subscribers needs a
  paid plan (the owner's decision; nothing has been purchased).
- *Branding on Free.* Removal is a paid add-on.
- *Re-subscription after an opt-out.* Whether a new double opt-in lifts
  Brevo's blocklist is **unverified**; test with a staging contact (below).
- *`{% elif %}` support.* `renderSeasonalSection` uses `if/elif/else`. Confirm
  in Brevo's template preview before the first campaign; if `elif` is not
  supported, switch to 13 independent `if` blocks.

**When MailerLite would be better:** if signed webhooks or its explicit
`resubscribe` flag outweigh cost. Its free plan (250 subscribers, no dynamic
content) is too small for 12-season editions, so it means Comfort from day one.
The adapter interface (`NewsletterProvider`) makes either swap a single file.

Sources: developers.brevo.com (createDoiContact, marketing webhooks, secured
webhooks, updateContact); help.brevo.com articles 208580669 (free plan),
12163873383186 (domain authentication), 360001030599 (if statements),
5317448358034 (blocklist); mailerlite.com/pricing; developers.mailerlite.com
(subscribers, webhooks, fields, groups).

## 2. Subscriber architecture

Convex tables (additive; `waitlist` and `contactMessages` are unchanged):

- **`subscribers`**: one row per address. `subscriberId` (`sub_` + UUID, the
  stable internal id used everywhere, including as the provider attribute
  `LP_ID`); `email` (normalised, unique); `season` (12 slugs or `unknown`);
  `status` (`pending` / `subscribed` / `unsubscribed` / `suppressed`) with
  `statusChangedAt` and `suppressionReason`; latest consent
  (`consentPurpose: "newsletter"`, `consentTextVersion`, `consentSource`,
  `consentRequestedAt`, `consentConfirmedAt`); `provider` and
  `providerSubscriberId` (stored, never relied on); `statusVersion`
  (incremented on every status change); `confirmationNonce` (double opt-in
  evidence); retry flags `providerConfirmationPending`,
  `providerAttributesPending`, `providerUnsubscribePending`;
  `providerCheckedAt` (sweep order); `preferenceTokenHash`;
  `appAccountId` / `appAccountLinkedAt` (future app).
- **`subscriberEvents`**: append-only history: `consent_requested`
  (purpose, wording version, source, season), `consent_confirmed`,
  (with `evidence: "doi-nonce"`), `unsubscribed`, `suppressed` (reason),
  `season_updated`, `app_account_linked`.
- **`rateLimits`**: fixed-window counters keyed by an HMAC of the client IP
  (IPv6 by /64; raw IPs are never stored), deleted hourly once expired.

### Status rules (`convex/newsletterModel.ts`)

| Event | Effect |
|---|---|
| Signup, new address | `pending` with a new confirmation nonce; confirmation email requested |
| Signup, `pending` | Re-send with the **same** nonce (max 3 emails per address per 24 h) |
| Signup, `unsubscribed` | New consent episode: `pending`, **new** nonce, old preferences token removed |
| Signup, `subscribed` or `suppressed` | Nothing (season and status unchanged) |
| Provider shows contact active **with our current nonce**, local `pending` | `subscribed` (`consent_confirmed`, evidence `doi-nonce`); then a preferences token and `LP_CONSENT=confirmed` are issued |
| Provider shows contact active without our nonce, local `pending` | Nothing: an import or manual addition is not consent |
| Any opt-out (ours, or first seen at the provider), and any push-back | Pushed to the provider as `emailBlacklisted` **and** `LP_CONSENT=withdrawn`, durably (§7) |
| Provider shows contact active, local `unsubscribed` or `suppressed` | Status unchanged; the opt-out is **pushed back** to the provider (for `suppressed`, added after the staging test on 2026-12-10 found a re-activated suppressed contact left emailable) |
| Provider blocked or list-unsubscribed | `unsubscribed` (a pending re-signup stays pending) |
| Provider blocked: hard bounce or spam complaint | `suppressed`, permanently |
| Contact missing from provider, local `subscribed` | `unsubscribed` (`provider_removed`) |
| Status changed while the provider was being read | Read discarded (`stale`); the next webhook or sweep reads again |
| Address unknown to Look Palette | Ignored, with no provider call |

Outbound calls can only request double opt-in, update attributes of a
confirmed subscriber, or unsubscribe. There is no subscribe, resubscribe or
unblock operation, and a test asserts no request body ever carries
`emailBlacklisted: false`, list changes or the nonce outside double opt-in.
So synchronisation can never override a provider unsubscribe or suppression.

### Flows

1. **Signup** (`POST /api/newsletter/subscribe`): validate, then the Convex
   mutation applies the rate limits and the rules above. The response (always
   202, same text, at least 600 ms) is sent **before** the provider is called:
   the double opt-in request runs in `after()` (Workers `waitUntil`), so
   neither its latency nor its failure is visible. It sends `SEASON`, `LP_ID`
   and `LP_DOI_NONCE`. A failed request is retried by reconciliation.
2. **Confirmation**: the person clicks the link in Brevo's double opt-in email.
   Brevo stores the attributes (including the nonce) and adds the contact to
   the list, then redirects to `/newsletter/confirmed` (static, records
   nothing). The `listAddition` webhook, or the next sweep, reads the contact;
   our nonce on an active contact means `subscribed`.
3. **Token issue**: right after confirmation the server creates a random
   preferences token, stores only its SHA-256, and writes `LP_PREF_TOKEN`,
   `LP_CONSENT=confirmed`, `SEASON` and `LP_ID` to the contact. If that write
   fails, reconciliation issues a fresh token.
4. **Preferences**: newsletter emails link to
   `/newsletter/preferences#t={{ contact.LP_PREF_TOKEN }}`. The token is in the
   fragment (never sent to servers or in Referer) and posted in a JSON body.
   A season change and an unsubscribe are each recorded locally first, with
   a pending flag (`providerSeasonPending`, `providerUnsubscribePending`),
   then pushed to the provider; the flag clears only when the provider
   accepts, and reconciliation retries it otherwise.
5. **Unsubscribe in email**: Brevo's own unsubscribe link (required in every
   campaign) blocks the contact; the `unsubscribed` webhook updates Look
   Palette.

### Reconciliation (scheduled)

Webhooks are fast but not guaranteed, so a scheduled job closes the gaps:
`POST /api/newsletter/reconcile` (bearer `NEWSLETTER_RECONCILE_TOKEN`) runs
`retryPendingProviderWork`:

1. pushes local opt-outs the provider hasn't acknowledged;
2. re-sends confirmation emails whose request failed or never ran (same
   nonce). A request made in the last 2 minutes is skipped, because its
   deferred call may still be running and a retry would send a second email;
   after 5 failures it gives up and records `providerConfirmationFailed`;
3. re-issues tokens/consent attributes that didn't reach the provider;
4. re-sends season changes the provider hasn't accepted;
5. re-reads the 25 least-recently-checked records (never-checked first;
   suppressed records included, so a re-activated one is blocked again) and
   applies the status rules.

Recommended schedule: every 15 minutes, which re-reads up to 2,400 records a
day, i.e. every record about daily for a list under ~2,000. Beyond that,
raise the sweep size or switch the sweep to Brevo's "contacts modified
since" listing. Every step is idempotent, and concurrent runs are safe
because of the status-version check.

How it is wired: `worker/scheduled.ts` builds the request and the Worker's
`scheduled()` handler sends it through the app itself. The **staging** Worker
has a Cron Trigger (`*/15 * * * *`, `cloudflare.config.ts`); it does nothing
until `NEWSLETTER_RECONCILE_TOKEN` is set. The **production** Worker has no
trigger until the launch (a test checks both).

**Durability rule:** every provider write is recorded in Convex *before* the
provider is called, as a pending flag that only the provider's acceptance
clears. So a request that returns, a Worker that stops mid-`after()`, or a
provider outage never loses work: the next scheduled run picks it up.

| Provider operation | Recorded before the call | Cleared by |
|---|---|---|
| Double opt-in request | `providerConfirmationPending` (in `requestSignup`) | `recordConfirmationRequest(delivered)` |
| Token + consent attributes | `providerAttributesPending` (in `issuePreferenceToken`) | `recordAttributesSynced` (same token only) |
| Season change | `providerSeasonPending` (in `updateSeasonByToken`) | `recordSeasonSynced` (same season only) |
| Unsubscribe push | `providerUnsubscribePending` (in the opt-out mutation) | `recordProviderUnsubscribed` |
| Webhook-triggered read | nothing to lose: a 5xx makes Brevo retry, and the sweep re-reads every record | n/a | Convex runs its own hourly cron to delete
expired rate-limit rows; it starts when the functions are deployed.

### Future app accounts

`newsletter:linkAppAccount` links an app account to an existing subscriber
only when the app attests it has verified the account holder controls the
address (`emailVerified: true`). It never creates a subscriber, never changes
status, and refuses an account or subscriber that is already linked
elsewhere. App sign-up must not subscribe anyone; joining the newsletter from
the app would use the same signup and double opt-in flow.

### Seasonal editions (`src/lib/newsletter/editions.ts`)

One issue = one campaign and one shared design: intro, a seasonal section,
outro. `editions` must cover all 12 seasons plus `unknown` (enforced).
`renderSeasonalSection` produces one Brevo conditional block keyed on
`contact.SEASON`, with content HTML-escaped and template braces neutralised.
Product recommendations are typed `never` until Channel3 permissions are
resolved. There is no delivery engine: campaigns are sent from Brevo.

## 3. Waitlist and consent boundaries

- The shopping-updates waitlist (`waitlist` table, `/api/subscribe`, footer,
  homepage and assessment-landing forms) is unchanged. Its consent covered
  "hear when seasonal shopping is ready", not a newsletter.
- Its 188 production records are **not** migrated, copied or emailed. A test
  asserts newsletter code never touches `waitlist`. Inviting waitlist members
  to the newsletter would need its own decision and a fresh opt-in.
- Newsletter consent: an unticked checkbox with versioned wording
  (`NEWSLETTER_CONSENT`), plus double opt-in. The server accepts only the
  current wording version.
- The assessment stays in the browser. The results page has only a plain link
  to `/newsletter` (a full page load, no season or answers in it), and people
  choose their season there. Palette guides preselect the guide's season (page
  context, not a result), which people can change.
- No analytics events are sent from the newsletter (analytics stay suspended).
- App accounts: signing up for or into a future app never subscribes anyone;
  `linkAppAccount` only links an existing subscriber after the app has
  verified the email address.

## 4. Security

### Review (2026-12-09) and fixes made in this PR

| Area | Finding | Resolution |
|---|---|---|
| Double opt-in evidence | Any contact active in Brevo counted as confirmed, including imports and manual additions | Confirmation requires the per-request nonce (`LP_DOI_NONCE`) that only our double opt-in carries; recorded as `evidence: "doi-nonce"` |
| `LP_PREF_TOKEN` | Sent to Brevo in the double opt-in request, so it existed before consent, and anyone triggering a re-send rotated it | Issued only after confirmation, written by us, replaced at every new confirmation; removed when an unsubscribed person signs up again |
| Conflicting events | A read that started before a status change could be applied after it, for example unsubscribing someone who had just confirmed (and a later sweep would then block them in Brevo) | Status version check: such reads are discarded as `stale` |
| Webhook amplification | Each webhook event caused a Brevo API read, even for unknown addresses | Unknown addresses are skipped before any provider call; at most 50 events per request |
| Email bombing | 3 confirmation emails per address per **hour** (up to 72 a day) | 3 per address per 24 hours |
| Timing | The signup response waited for Brevo, so slow or failed provider calls showed which addresses were sent an email | Provider call moved to `after()`; response floor 600 ms |
| IPv6 | A per-address limit is bypassed by rotating within a /64 | IPv6 clients are keyed by /64 |
| Hashed-IP retention | Rate-limit rows were never deleted | Hourly Convex cron deletes rows two hours after their window ends |
| Missed webhooks | No safety net | Scheduled sweep (above) |
| List-level unsubscribe | Treated as "removed" rather than an opt-out | Read from `listUnsubscribed` as an unsubscribe |

### Current controls

- **Preferences token:** 32 random bytes (Web Crypto). Only its SHA-256 is
  stored in Convex; the plaintext exists only in Brevo (`LP_PREF_TOKEN`) and in
  emails. No expiry by design (unsubscribe links must keep working), so a
  forwarded email lets its recipient change the season or unsubscribe. That is
  the normal trade-off for preference links, and the page shows only a masked
  address. Lookups are rate-limited (20 per client per 15 minutes), and the
  page answers one 404 for malformed and unknown tokens. Leak paths:
  - Brevo users and API keys can read the attribute, so keep keys minimal.
  - Brevo click tracking rewrites links through its redirect domain and
    records the destination, including the fragment. I found **no
    documented way to exclude one link** in a Brevo campaign, and
    transactional tracking can only be turned off on request (Enterprise).
    The exposure is to Brevo only, which already stores `LP_PREF_TOKEN`, but
    it adds the token to click reports. Staging step 7 checks what Brevo
    actually does; before launch the owner chooses (§11, gate 3).
  - The double opt-in link (`{{ params.DOIurl }}`) is Brevo's own URL. It
    carries Brevo's confirmation token, not ours; the redirect target
    `/newsletter/confirmed` carries nothing and records nothing.
- **Logs:** no route logs a request body, URL, token or address. Errors are
  logged as a fixed label plus the error's name, status and a message passed
  through `redactForLog` (addresses, URL-encoded addresses and any run of 32+
  token-like characters are removed). Worker request logs are off
  (`invocationLogs: false`), so URLs aren't logged by Cloudflare either.
- **Provider keys** are server-only: `BREVO_API_KEY` in production,
  `BREVO_STAGING_API_KEY` elsewhere, and a staging key equal to the
  production key is refused. The build scan finds no keys or Convex URLs in
  the client bundle.
- **Server secret:** every newsletter Convex function requires
  `CONVEX_SERVER_SECRET` (≥ 32 characters, constant-time check, fails
  closed). Each Convex deployment and its Worker share one value, and the
  values differ between deployments, so a misconfigured preview cannot write
  to production.
  - It is a Worker **secret**, never a plain var or a build variable, so it
    is not inlined into any bundle.
  - It travels only as a function argument over HTTPS. Convex logs function
    names, not arguments.
  - Client IPs are keyed with a separate Worker-only secret,
    `RATE_LIMIT_KEY_SECRET` (T14.6 PR B), also required by the newsletter
    routes. If `CONVEX_SERVER_SECRET` leaks, rotate it on the Convex
    deployment and the Worker together (`CONVEX_SERVER_SECRET_PREVIOUS`
    bridges the switch).
- **Backend gate (T14.6 PR B):** every newsletter Convex function also
  requires `NEWSLETTER_BACKEND_ENABLED=true` on the deployment, checked after
  the secret. The form mutations use the same secret, so this keeps the
  newsletter shut on a deployment that has the secret for the forms. While
  off, the functions refuse before reading or writing; the website answers
  503. Set it only at the newsletter launch (§7).
- **Webhook:** `Authorization: Bearer NEWSLETTER_WEBHOOK_TOKEN` (≥ 32
  characters, constant-time). Brevo does not sign payloads, so the body is a
  hint only: state is read back from the Brevo API with our key. A leaked
  token therefore allows only re-reads of known addresses, never a state
  change that Brevo doesn't confirm. Responses: 401 when unauthorised, 503
  so Brevo retries, 200 otherwise.
- **Browser routes** accept only same-origin `application/json` (no CORS),
  with a 4 KB body cap.
- **Enumeration:** signups get an identical status, body and minimum time.
- **Persistent rate limits** in Convex: 5 signups per client per 15 minutes,
  200 per hour in total, 3 confirmation emails per address per 24 hours, and
  20 preference actions per client per 15 minutes.
- **No automatic subscriptions:**
  - `linkAppAccount` never creates or subscribes anyone.
  - App sign-up has no newsletter path.
  - The waitlist is never read or written by newsletter code (tested).
  - The provider never creates Look Palette subscribers.
- **Accepted:** a production build contains an unlinked, hashed client chunk
  with the newsletter form text. It holds no secrets.

## 5. One shared Brevo account: isolation and setup

### 5.1 Why one account, and what it shares

Brevo's Free, Starter and Standard plans allow **one account per company**,
and sub-accounts are an Enterprise feature. Staging tests and future
production therefore share one Brevo account. These things are account-wide
and cannot be separated:

| Shared | Consequence | Mitigation |
|---|---|---|
| Contacts and their attributes | A test address and a production subscriber with the same email are **one contact**; staging would overwrite its `SEASON`, `LP_PREF_TOKEN`, `LP_CONSENT`, `LP_DOI_NONCE` | Test addresses are dedicated plus-addresses (e.g. `owner+lp-test-1@…`) that are never used to subscribe in production |
| Blocklist (`emailBlacklisted`) | Unsubscribing or a complaint in a test blocks that address for every list | Same: dedicated test addresses only |
| API keys | No per-list scoping found: a staging key can read and change production contacts | Separate key per environment; the staging key exists only during a test window and is deleted afterwards; the app enforces the boundary (below) |
| Marketing webhooks | Fire for events on all lists; I found no per-list filter | Before production launch the staging webhook is deleted; meanwhile each environment ignores addresses it doesn't own |
| Sender, domain authentication, templates | Shared (harmless) | Test templates are named `LP TEST …` |
| Sending quota (300/day on Free) | Tests consume the production quota | Tests send a handful of emails |
| API IP security | Brevo auto-authorises (per /24) the IPs that use a new key during a learning phase, then can block unknown IPs with `401 unrecognised IP address`; Workers have no fixed egress IPs | **Left at the default** (owner's decision, 2026-12-10). Owner check 2026-12-16: blocking had in fact been deactivated; API-key blocking is now on under gate 4 option B (`NEWSLETTER-READINESS.md` §3). Calls that are blocked are recorded and retried (§2, durability rule), and Brevo emails the owner. A separate review before launch (§11, gate 4) |

**Application-side isolation (implemented in PR #24):**

1. **Authorised test recipients.** Outside production with the real provider,
   `NEWSLETTER_TEST_RECIPIENTS` must list the exact addresses you approve.
   Any other address is refused: by the signup route (403, nothing written),
   by reconciliation and webhooks (no lookup), and again by a guard wrapped
   around the provider itself. Without the variable the provider is not
   configured at all (fails closed).
2. **Test list only.** Outside production, the Brevo adapter reads the
   configured list's name before its first call and refuses any list whose
   name doesn't start with `LP TEST`. Production refuses an `LP TEST` list.
3. **Separate keys.** Production reads only `BREVO_API_KEY`, staging only
   `BREVO_STAGING_API_KEY`, and a staging key equal to the production key is
   refused.
4. **Separate Convex data.** Staging uses the dev Convex deployment with its
   own `CONVEX_SERVER_SECRET`; production subscribers never exist there.
5. **Campaign audience.** Production campaigns must target the segment
   "production list **and** `LP_CONSENT` = confirmed". The test list is
   never part of it.
6. Real subscribers are never used in tests, and the 188 waitlist records
   are never imported.

**Limitations that remain:**
- The staging webhook receives events for **every** contact in the account,
  including real subscribers once there are any. Staging ignores addresses
  that aren't approved test recipients (no lookup, no write, no log line),
  but the payloads still reach the staging Worker. Today the account has no
  real subscribers; the staging webhook is deleted after the test.
- A staging key that leaks while production subscribers exist exposes them.
  Keep the test key's lifetime short, and run no staging tests against the
  shared account after launch unless you accept that risk.
- The `LP_CONSENT` segment relies on our attributes. A person editing
  attributes in the dashboard can defeat it, so never edit `LP_*` attributes
  by hand.

### 5.2 What I can automate, and what needs you

| Step | Who | How |
|---|---|---|
| Account security (2FA, users) | **You, dashboard** | §5.3 |
| Sender `hey@lookpalette.com` + verification code | **You, dashboard** (the code goes to the mailbox) | §5.4 |
| Domain authentication: add the domain in Brevo | **You, dashboard** | §5.5 |
| DNS records in Cloudflare | **You, Cloudflare dashboard**, after approval | §5.5 |
| API key creation and storage | **You, dashboard** (Brevo shows it once) | §5.6 |
| Contact attributes (5 × text) | Script (API) or dashboard | `scripts/brevo-setup.mjs --apply` |
| Folder + `LP TEST newsletter` list | Script or dashboard | same |
| DOI template (`tag: optin`, `{{ params.DOIurl }}`) | Script or dashboard | same (after the sender is verified) |
| Marketing webhook with bearer auth | **Script only.** Brevo sets webhook auth through its API | same, with `NEWSLETTER_WEBHOOK_URL`/`_TOKEN` |
| Reading the exact DNS records Brevo wants | Script (read-only) | the plan output |
| Worker secrets, dev Convex deploy and secret | Me, after approval of the test | §6 |

`scripts/brevo-setup.mjs` is idempotent and defaults to a **read-only
plan**. It never touches contacts, sends email or deletes anything, and never
prints the key. Run it with a key, either yourself or by giving me one
through a secret request, never in chat.

### 5.3 Secure the account (dashboard)

1. **Two-factor authentication:** profile menu → *Security* → enable 2FA with
   an authenticator app. Store the recovery codes in your password manager.
2. **Users:** *Settings → Users*. Only the owner (Free allows one user).
3. **Login alerts:** in *Security*, keep new-login notifications on.
4. **API IP security: leave it at the default.** Don't deactivate it (owner's
   decision, 2026-12-10: no security control is switched off without a
   separate review). What to expect:
   - While a new key is in its learning phase, Brevo authorises the /24 of
     each IP that uses it, so the staging test runs normally.
   - Later, a call from a Cloudflare egress IP Brevo hasn't seen can fail
     with `401 unrecognised IP address`, and Brevo emails you about it
     (*Authorised IPs → Unknown IP addresses to review*). Don't approve an
     IP you don't recognise; tell me, and I'll check it against the Worker's
     failure log.
   - The app records each failed call and retries it (§2), so nothing is
     lost, but emails are delayed until the IP is authorised.
   - The production approach is decided in the pre-launch review (§7,
     gate 4).
5. **Company and address:** *Settings → Your company*. Enter the legal name
   and postal address that appear in every marketing footer.
6. **Integrations:** don't connect any (WordPress, Shopify, Zapier and so on)
   and don't import contacts.

### 5.4 Contact attributes, test list and sender

**Attributes** (*Contacts → Settings → Contact attributes → Add a new
attribute*). Category **Normal**, type **Text** for all five. Keep the names
exactly as below, uppercase:

| Name | Type | Written by |
|---|---|---|
| `SEASON` | Text | Look Palette: a slug such as `soft-autumn`, or `unknown`. Text rather than a category, so API values are plain strings |
| `LP_ID` | Text | Look Palette: the stable subscriber id |
| `LP_DOI_NONCE` | Text | Look Palette via double opt-in only: the confirmation evidence |
| `LP_PREF_TOKEN` | Text | Look Palette after confirmation: the preferences link |
| `LP_CONSENT` | Text | Look Palette after confirmation: `confirmed` |

**Test list** (*Contacts → Lists → Add a folder* "Look Palette", then *Add a
list* "LP TEST newsletter" inside it). The name **must** start with
`LP TEST`, because the app checks it. Note the list id; it is shown in the
list URL or the list table. Create **no** production list yet.

**Sender** (*Senders, Domains & Dedicated IPs → Senders → Add a sender*):
name "Look Palette", email `hey@lookpalette.com`. Brevo emails a code to that
mailbox; enter it to verify. Use no other sender.

### 5.5 Double opt-in template

The script creates this template with an accessible HTML body once the sender
is verified. In the dashboard: *Campaigns → Templates → New template*.

- Template name: `LP TEST newsletter: confirm your subscription`.
- Subject: "Confirm your Look Palette newsletter subscription". Sender:
  Look Palette `<hey@lookpalette.com>`. Reply-to: `hey@lookpalette.com`.
- Body: one button "Confirm my subscription" whose link is exactly
  `{{ params.DOIurl }}`, plus "If you didn't ask for this, ignore this email
  and you won't hear from us." No marketing content and no third-party
  images.
- *Template settings*: tag **`optin`** (this marks it as a double opt-in
  template), then **Activate** it. Note the template id.
- The script's plan reports the tag and active state. Brevo's API refuses a
  template that isn't DOI-compliant.
- Don't use a Brevo form's "double confirmation" option or the default DOI
  email (Brevo says those work only for Brevo forms).

### 5.6 API key and webhook

1. *Settings → SMTP & API → API keys → Generate a new API key*. Name it
   `look-palette-staging-test` and copy it once.
   - **Don't** paste it into chat, the repository or a ticket.
   - Store it in your password manager.
   - I'll set it as the staging Worker secret `BREVO_STAGING_API_KEY`
     through a secret request when we run the test.
   - Delete this key when the test window ends. Production gets its own key
     (`look-palette-production`) at launch, stored only as the production
     Worker secret `BREVO_API_KEY`.
2. Webhook (staging, for the test window): created by the script with
   `NEWSLETTER_WEBHOOK_URL=https://look-palette-staging.benjamin-curtain.workers.dev/api/newsletter/webhook`
   and a fresh `NEWSLETTER_WEBHOOK_TOKEN` (`openssl rand -base64 48`).
   - Events: unsubscribed, hardBounce, spam, listAddition, contactUpdated,
     contactDeleted.
   - Auth: `{"type":"bearer","token":"…"}`. The token is also the staging
     Worker secret `NEWSLETTER_WEBHOOK_TOKEN`.
   - **Delete this webhook after the test.** The production webhook is
     created at launch with its own token.

### 5.7 Domain authentication and DNS

**Current records**, checked read-only 2026-12-09 from two public resolvers.
The Cloudflare API token I have can read the zone but not its DNS records,
so proxy status was not readable.

| Name | Type | Value |
|---|---|---|
| `lookpalette.com` | NS | `emily.ns.cloudflare.com`, `rajeev.ns.cloudflare.com` |
| `lookpalette.com` | MX | `1 smtp.google.com` |
| `lookpalette.com` | TXT | `v=spf1 include:_spf.google.com ~all` |
| `lookpalette.com` | TXT | `google-site-verification=BHnU…` |
| `google._domainkey` | TXT | Google Workspace DKIM (`v=DKIM1;k=rsa;p=MIIB…`) |
| `_dmarc` | TXT | **none** |
| `brevo1/brevo2._domainkey` | CNAME | **none** |
| `lookpalette.com` | CAA | Cloudflare's CA set (Let's Encrypt, Google, DigiCert, Sectigo, SSL.com) |
| DS (DNSSEC) | | none |

**Records Brevo will require** (*Senders, Domains & Dedicated IPs → Domains →
Add a domain* `lookpalette.com` → **Authenticate manually**). The values
are generated for this account. I can't see them until the domain is added;
then `scripts/brevo-setup.mjs` prints them, or you copy them from the
dashboard:

| Type | Name | Value | Cloudflare | Affects Google? |
|---|---|---|---|---|
| TXT | `lookpalette.com` (`@`) | `brevo-code:<from Brevo>` | n/a | No: a separate TXT; SPF and site verification untouched |
| CNAME | `brevo1._domainkey` | `<from Brevo>` | **DNS only** (grey cloud) | No: different selector from `google._domainkey` |
| CNAME | `brevo2._domainkey` | `<from Brevo>` | **DNS only** | No |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:hey@lookpalette.com` | n/a | Yes, but `p=none` only reports; it is the **single** DMARC record |

Rules:
- Don't change the MX, the SPF record or `google._domainkey`. Brevo needs no
  SPF include: it signs with DKIM and uses its own return path.
- Keep exactly **one** DMARC record. If Brevo offers to replace or add one,
  decline and use the record above.
- Before adding DMARC, confirm Google Workspace DKIM signing is turned on
  (Admin console → Apps → Gmail → Authenticate email: "Authenticating
  email"). Otherwise Workspace mail would fail DMARC alignment once the
  policy tightens. With `p=none` nothing is rejected.
- `rua` reports go to `hey@lookpalette.com`. Use a dedicated mailbox if you
  prefer.
- Tighten to `p=quarantine` only after two to four weeks of clean reports,
  as a separate decision.
- Nothing is applied without your approval.

### 5.8 Secrets for the staging test (Worker secrets, set by me after approval)

| Secret | Value |
|---|---|
| `NEWSLETTER_PROVIDER` | `brevo` |
| `BREVO_STAGING_API_KEY` | the test key (§5.6) |
| `BREVO_NEWSLETTER_LIST_ID` | the `LP TEST newsletter` list id |
| `BREVO_DOI_TEMPLATE_ID` | the template id |
| `NEWSLETTER_CONFIRMED_URL` | `https://look-palette-staging.benjamin-curtain.workers.dev/newsletter/confirmed` |
| `NEWSLETTER_TEST_RECIPIENTS` | the addresses you approve |
| `NEWSLETTER_WEBHOOK_TOKEN`, `NEWSLETTER_RECONCILE_TOKEN` | fresh random values (the reconcile token also switches on the staging Cron Trigger's run) |
| `CONVEX_SERVER_SECRET` | dev value, also set on the dev Convex deployment |

## 6. Controlled real-provider staging test (needs approval)

**Preconditions (approval needed for each):**
1. Dashboard setup §5.3–§5.6 done.
2. You approve the **test addresses**, e.g. three plus-addresses of your own
   (`…+lp-test-1@…`, `…+lp-test-2@…`, `…+lp-test-3@…`) that will never
   subscribe in production.
3. I deploy:
   - the PR #24 build to the **staging** Worker (from a clean worktree);
   - the newsletter Convex functions to the **dev** deployment, with its
     `CONVEX_SERVER_SECRET`;
   - the Worker secrets in §5.8.
4. Emails sent: confirmation emails to the approved addresses only, plus a
   campaign **preview** or **test send** to one approved address for the
   `{% elif %}` check. No campaign is sent to a list.

Throughout: signups use the staging site or a scripted `fetch` to its API;
state is read from dev Convex (counts and statuses only) and Brevo (the test
contacts only).

| # | What it verifies | Procedure | Pass criteria |
|---|---|---|---|
| 1 | Pending before confirmation | Sign up T1 (Soft Autumn) | 202; Convex `pending` with a nonce; Brevo contact absent or not on the list; no `LP_PREF_TOKEN` |
| 2 | Evidence of the actual click | Before clicking, add T1 to the test list by hand, then run reconcile | Still `pending` (no nonce). Afterwards remove T1 from the list |
| 3 | `LP_DOI_NONCE` can't confirm an unconfirmed signup | Before clicking, inspect T1 in Brevo (attributes); set `LP_DOI_NONCE` by hand to a **wrong** value and run reconcile | No `LP_DOI_NONCE` stored before the click; a wrong value never confirms. **If Brevo stores DOI attributes before the click, stop**: the evidence model must change |
| 4 | Confirmation | Click the link in T1's email | Redirect to `/newsletter/confirmed`; the webhook (or reconcile) makes it `subscribed`, evidence `doi-nonce`; Brevo shows `LP_CONSENT=confirmed`, `LP_PREF_TOKEN`, `SEASON=soft-autumn` |
| 5 | Duplicates don't subscribe | Sign up T1 again (different season); sign up T2 four times | T1: same 202, no email, season unchanged. T2: at most 3 emails, still `pending` |
| 6 | Season sync | Open T1's preferences link; change to Deep Winter. Then, with a wrong `BREVO_STAGING_API_KEY` for a moment, change to Cool Winter, restore the key and let the scheduled run (or a manual reconcile) retry | Convex and Brevo `SEASON=deep-winter`; a `season_updated` event. Failed change: Convex `cool-winter` with `providerSeasonPending`, then Brevo `cool-winter` and the flag cleared |
| 7 | Token leakage | Check the request log in the browser devtools; the Worker logs (`wrangler tail`) for the whole test; the confirmation email's and a test campaign's raw link `href`s; Brevo's click report after clicking | Token only in the fragment and the POST body; not in any URL, Referer or log line, and no address in any log line. **Record** whether Brevo rewrites the DOI link and the preferences link, and whether the click report shows the fragment (input to §11 gate 3) |
| 8 | `{% elif %}` content | Render `renderSeasonalSection` for a sample issue into a test campaign for the test list; use **Preview** per contact (T1 = Deep Winter, T2 = unknown), or one test send to T1 | Correct section per contact; `else` for unknown. If `elif` fails, switch to independent `if` blocks |
| 9 | Unsubscribes aren't reversed | Unsubscribe T1 with Brevo's link | Webhook → `unsubscribed`; then re-activate T1 by hand in Brevo and run reconcile: pushed back to blocked. Signing T1 up again → `pending` only, never `subscribed` without a new click |
| 10 | Re-subscription after an opt-out | T1 clicks the new confirmation | Record whether Brevo's DOI lifts the blocklist (**verify**); either way Look Palette subscribes only with the new nonce |
| 11 | Hard bounce / complaint suppressed | **Simulated**: real bounces or complaints can't be produced safely. Blocklist T3 by hand, send the webhook `hard_bounce` then `spam` for T3 with the token | `suppressed` with the reason; a later signup or re-activation never resubscribes |
| 12 | Webhook authentication | POST the webhook with no, wrong and right token; an event for a non-test address | 401, 401, 200; non-test address: 200 with no Brevo API call (Worker log) |
| 13 | Reconciliation and durable retries | Temporarily set a wrong `BREVO_DOI_TEMPLATE_ID`, sign up T2, restore it, wait for the next `*/15` scheduled run; also call reconcile by hand straight after a fresh signup | T2 `providerConfirmationPending` after the failed call, then the email arrives on the scheduled retry (one email, not two); a reconcile within 2 minutes of a signup sends nothing extra; the Worker log shows the scheduled run |
| 14 | Isolation | Sign up a non-approved address on staging; inspect other Brevo lists | 403 and nothing written; no change to any non-`LP TEST` list |
| 15 | Clean-up | Delete the T1–T3 contacts in Brevo, the staging webhook and the test API key; delete the dev Convex test records | The account is back to no contacts; no staging credentials left |

### Results of the staging test (2026-12-10)

Run on the staging Worker (PR #24 `c03b935`; Convex `43bd660` on dev after
the fix) against the shared Brevo account: list `LP TEST newsletter` (id 4),
DOI template id 1, approved addresses `hey+lp-test-1/2/3@lookpalette.com`
(T1–T3). Production Worker and production Convex were not touched. Redacted
records: `docs/evidence/t13-staging-2026-12-10.json`.

**Not an unconditional 15/15.** The categories below are separate on
purpose.

**A. Passed as designed**

| # | Result |
|---|---|
| Allow-list | Four unlisted look-alikes (other domain, `hey@`, `+lp-test-4`, suffix trick): 403, nothing written |
| 1 | `pending` with a nonce; **Brevo had no contact at all before the click**: the nonce isn't stored early |
| 2 | Contact created and listed by API before the click: still `pending` |
| 3 | Wrong `LP_DOI_NONCE` on an active contact: still `pending` |
| 4 | Real clicks (owner's browser on `/newsletter/confirmed`, then Brevo's webhook) → `subscribed`, evidence `doi-nonce`; Brevo got `LP_CONSENT=confirmed`, a 43-char `LP_PREF_TOKEN`, `SEASON` |
| 5 | Duplicate signup of a confirmed address: same 202, no request, season kept. A pending episode: 3 requests in 24 h, the 4th ignored. 6th signup from one client in 15 min: 429 |
| 6 (sync) | 13/13 season changes via the preferences API reached Convex and Brevo |
| 7 (logs) | 121 requests, 6 console lines: no address, token, nonce or key in any log line or URL |
| 8 | No-send `POST /smtp/template/preview` per contact: 13/13 editions exact; empty or invalid `SEASON` → `unknown` (`{% else %}`). Needs an existing contact |
| 9 | Preferences-page unsubscribe pushed the block. A manual unblock was re-blocked within 8 s by Brevo's `contactUpdated` webhook alone. A Brevo-side block became `unsubscribed` by webhook alone. Re-signup stays `pending` and blocked until a new click |
| 10 | Recorded behaviour: **Brevo sends DOI emails to blocklisted contacts, and the DOI click lifts the blocklist.** Look Palette re-subscribed only on the new nonce and issued a new token |
| 12 | No token, wrong token, basic auth: 401. Forged unsubscribe for an active contact: no change. Non-test address: ignored |
| 14 | Account: 3 test contacts + the pre-existing contact in "Your first list" (unchanged); 0 campaigns |

**B. Passed, but the success path ran through a manual reconcile**

| # | What happened |
|---|---|
| 6 (failure) | With an invalid key, the season change was recorded (`providerSeasonPending`). The 01:15 UTC scheduled run attempted and failed it (as intended). After the key was restored, a **manual** reconcile delivered it, before the next scheduled run |
| 13 | Broken template id: failure recorded, 202 unchanged; a reconcile within 2 min sent nothing. The retry that delivered exactly one email ran from a **manual** reconcile. The `*/15` trigger is proven to fire and call the route (01:15 UTC) but not proven to complete a successful retry |

**C. Failed, fixed, re-tested**

| # | What happened |
|---|---|
| 11 | Simulated hard bounce and spam → `suppressed`; re-signup sends nothing. But a manual unblock in Brevo left the contact **active and emailable**: reconcile ignored suppressed records and the sweep skipped them. Fixed in `43bd660`; re-run on staging: blocked again, still `suppressed` |

**D. Changed after the test, unit-tested only (not run against Brevo)**

- `c6b3feb`: every opt-out also sets `LP_CONSENT=withdrawn` (one PUT with
  `emailBlacklisted: true`), opt-outs first seen at Brevo are pushed back,
  and unsubscribing a contact Brevo no longer has counts as done (§7).
  The combined PUT and the 404 handling are **unverified against Brevo**.

**E. Incomplete or unverified**

- **Click tracking (step 7):** the raw `href` of the DOI button was not
  captured, so whether Brevo rewrites it through a tracking domain is
  unknown (§8).
- **Inbox placement:** ordinary external emails to all four
  `hey…@lookpalette.com` addresses went **to spam** (owner, before the
  test). Brevo's DOI emails were all **delivered**; the two later T2 emails
  were in the **inbox**; placement of the first three wasn't recorded.
  Delivery is verified; reliable inbox placement is not.
- **Real bounces and complaints:** simulated (manual block plus
  authenticated test webhooks), not produced by real mail.
- **Clean-up (step 15):** see §9. The webhook can't be deleted with the
  test key (`permission_denied`) and is left for the owner.

### Pre-test confirmations (owner's conditions, 2026-12-10)

| Condition | How it holds | Evidence |
|---|---|---|
| 1. IP blocking left at the default | §5.3 step 4 no longer deactivates it; failures are recorded and retried | this document |
| 2. Only authorised test addresses can be contacted | The only email Look Palette causes is Brevo's DOI email, requested only by `requestConfirmation`. Outside production: the signup route refuses other addresses before any write (403); reconcile, webhooks and retries skip them; and `restrictRecipients` wraps the Brevo adapter so every provider method throws for them. No campaign is created | `tests/newsletter/service.test.ts` ("staging on the shared Brevo account"), `tests/newsletter/provider.test.ts`; staging step 14 |
| 3. The staging key and webhook can't touch real subscriber records through the app | The adapter only calls `GET/PUT /contacts/{email}` and `POST /contacts/doubleOptinConfirmation` for one address at a time, and every one passes the allow-list; it has no list-wide, import, delete or campaign call. Webhook events for other addresses get no lookup and no write. The list guard refuses any non-`LP TEST` list. (The key itself is account-wide: a leaked key could; hence its short life.) | as above; staging steps 12, 14 |
| 4. Confirmation, unsubscribe and preference links not tracked or logged | Logging: §4 "Logs". Tracking: the DOI link is Brevo's own; the unsubscribe link is Brevo's `{{ unsubscribe }}`; the preferences link can't be excluded per link as far as documented, so staging step 7 measures it and §11 gate 3 decides | staging step 7 |
| 5. Asynchronous provider work durably recorded before the request completes, with retries | §2 durability rule (all four writes); staging Cron Trigger every 15 minutes; 2-minute grace against duplicate emails | `tests/newsletter/service.test.ts` ("durable retries"); staging steps 6, 13 |
| 6. DOI evidence is a hard launch gate | §11 gate 1 | staging steps 2–4 |

## 7. Suppression and sending eligibility (review, 2026-12-10)

**Authoritative state:** Look Palette's `subscribers.status` in Convex.
Brevo never creates or upgrades a Look Palette subscriber; its state is read
back and the status rules (§2) decide.

**What makes a contact eligible for a campaign (in Brevo, at send time):**
on the production list **and** not blocklisted **and**
`LP_CONSENT = "confirmed"`. Brevo enforces its own blocklist regardless.
Since `c6b3feb`:

- Only `issueTokenAndSync` writes `LP_CONSENT=confirmed`, and only after
  `applyProviderObservation` matched the latest nonce (a real DOI click).
- **Every opt-out withdraws it.** `provider.unsubscribe` sends one PUT:
  `emailBlacklisted: true` and `LP_CONSENT: "withdrawn"`. This covers
  opt-outs made on the preferences page, opt-outs first seen at Brevo
  (webhook or sweep), suppression, and re-activations pushed back. Each is
  flagged `providerUnsubscribePending` before the call and retried until
  Brevo accepts. A contact Brevo no longer has counts as done.
- Brevo's DOI click applies only the DOI request's attributes (`SEASON`,
  `LP_ID`, `LP_DOI_NONCE`), never `LP_CONSENT`.

| Question | Answer | Evidence |
|---|---|---|
| Can a voluntarily unsubscribed contact re-subscribe without a new DOI? | No. A signup starts a new episode with a **new** nonce; only a contact carrying that nonce confirms. Old nonces, list additions and unblocks don't | Staging 2, 3, 9, 10; `service.test.ts` |
| Can ordinary signup or confirmation lift a hard-bounce or spam suppression? | No. Signups for `suppressed` are ignored (no email), and `reconcile` never changes a suppressed status | Staging 11; `convex-newsletter.test.ts` "suppresses … permanently" |
| Does a manual unblock in Brevo change Look Palette's state? | No. Status is unchanged; the block is pushed back (unsubscribed: before and after the fix; suppressed: since `43bd660`) | Staging 9, 11 (re-run) |
| Can stale or out-of-order webhooks re-activate a suppressed contact? | No. Webhooks are hints; state is read from the API. A read that started before a status change is discarded (`statusVersion`). Suppressed status has no transition out | `convex-newsletter.test.ts` "skips a read that started before a status change" |
| Do reconciliation failures make suppressed contacts eligible? | Not by themselves. A failed push leaves the flag and is retried every run; the opt-out is already recorded locally | `service.test.ts` "keeps the consent withdrawal queued …" |

**The window between a manual unblock and reconciliation.** Before
`c6b3feb`, an unblocked (or old-link re-confirmed) contact kept
`LP_CONSENT=confirmed` and was **eligible** until the webhook or sweep
blocked it again: seconds with the webhook, up to a sweep cycle without it
(25 records per 15-minute run). Since `c6b3feb` the marker is already
`withdrawn` by then, so unblocking alone doesn't make the contact eligible.
This is unit-tested, **not yet verified against Brevo**.

**Residual risks** (launch blockers in §11):

1. **An opt-out push that hasn't reached Brevo yet.** An unsubscribe on the
   preferences page while Brevo is unreachable: Look Palette records it,
   but Brevo still has the contact eligible until the retry succeeds. Gate:
   no campaign is sent while any `providerUnsubscribePending` record exists.
2. **Manual edits to `LP_*` attributes or the segment** in the dashboard
   bypass all of this. Policy: never edit them by hand; review the segment
   definition before each send.
3. **Contacts confirmed before `c6b3feb`** carry `LP_CONSENT=confirmed`
   and no withdrawal. In production there are none. The three test
   contacts are blocklisted and only on the test list.
4. **Sweep latency** for missed webhooks (re-reads 25 per run). Gate: a
   full reconciliation pass just before each send.

No campaign infrastructure was added; the pre-send gate is a launch
requirement.

## 8. Click tracking and sensitive URLs (review, 2026-12-10)

| URL | What it carries | Tracking exposure |
|---|---|---|
| DOI button `{{ params.DOIurl }}` | Brevo's own confirmation token (Brevo generates the URL) | If rewritten, only through Brevo. **Not verified** |
| Redirect `/newsletter/confirmed` | Nothing (static page, records nothing) | None |
| `LP_DOI_NONCE` | Never in any URL: an attribute only | None |
| Preferences `/newsletter/preferences#t=<token>` | The preferences token, in the fragment (never sent to our server or in Referer) | Only in campaigns, and none were sent. A tracking redirect would record it at Brevo, which already stores `LP_PREF_TOKEN` |
| Brevo `{{ unsubscribe }}` | Brevo's own link | Brevo-hosted |

**Evidence:** none on rewriting. The owner reported the landing page, not
the button's raw `href`. **Brevo controls:** I found no documented per-link
opt-out in Brevo. Community answers say transactional tracking can be
turned off only on request (Enterprise); this is unverified. So disabling
tracking on these links is **not confirmed possible**, and this stays a
launch blocker (§11 gate 3). Options if Brevo does rewrite them:
- accept Brevo-only exposure;
- ask Brevo to disable tracking;
- or drop the token from campaign links in favour of a "send me my
  preferences link" request.

## 9. Brevo resources after the test (inventory, 2026-12-10)

| Resource | Id | Status | Keep? |
|---|---|---|---|
| Sender "Look Palette" `hey@lookpalette.com` | 2 | Active | **Production foundation** |
| Domain `lookpalette.com` authentication (brevo-code, `brevo1/2._domainkey`, DMARC `p=none`) | n/a | Authenticated | **Production foundation** |
| Attributes `SEASON`, `LP_ID`, `LP_DOI_NONCE`, `LP_PREF_TOKEN`, `LP_CONSENT` (Text) | n/a | Exist | **Production foundation** |
| Folder "Look Palette" | 3 | Exists | **Production foundation** |
| List "LP TEST newsletter" | 4 | Holds the 3 test contacts | Test-only; keep (holds the blocked test contacts) |
| Template "LP TEST newsletter: confirm your subscription" (`optin`, active) | 1 | Test-only by name; content reusable | Keep (owner). Production gets its own DOI template |
| Template "LP TEST seasonal preview (never sent)" (inactive) | 2 | Test-only | Keep (owner) |
| Contacts `hey+lp-test-1/2/3@lookpalette.com` | 2, 4, 3 | All blocklisted | Keep blocked until the owner approves removal. Brevo advises against deleting blocklisted contacts |
| Marketing webhook → `look-palette-staging…/api/newsletter/webhook` | **2734398** | Exists; staging answers 401 | **Owner deletes** (the test key gets `permission_denied`) |
| API key used for the test (created 2026-12-10, kept in `.env.local` as `BREVO_API_KEY`) | n/a | Removed from `.env.local` and from staging | **Owner revokes** in Brevo |
| "Your first list" (1 pre-existing contact), sender "Via Ventures" | 2, 1 | Untouched | Not part of T13 |

**Clean-up completed by me:**
- Staging Worker: all 9 test secrets removed; only `CONVEX_PREVIEW_URL`
  remains. Newsletter API: webhook and reconcile 401, signup 503. The
  provider defaults to the mock, and no Brevo key exists there.
- The staging `*/15` trigger stays but can't act: `reconcileRequest` returns
  nothing without `NEWSLETTER_RECONCILE_TOKEN`; the route would 401 and
  then 503 (no server secret, no provider).
- Dev Convex (`woozy-starling-17`, verified as the development
  deployment): deleted exactly 3 `subscribers`, their 28
  `subscriberEvents`, and the 3 `rateLimits` rows created by the test.
  - A temporary internal function, never committed, refused any record not
    tied to the approved addresses; it was removed and dev redeployed from
    the committed code.
  - `waitlist` and `contactMessages` untouched; no pending provider work
    remained.
  - Redacted evidence: `docs/evidence/t13-staging-2026-12-10.json`.
- `BREVO_API_KEY` removed from `.env.local`; no copy remains in temporary
  files; the log capture and the build worktree are deleted.
- Dev Convex keeps its own `CONVEX_SERVER_SECRET` (dev only, harmless; the
  staging Worker no longer has it).

## 10. Merging PR #24 while the newsletter is disabled

| Concern | Finding |
|---|---|
| Production signup or sending | `newsletterLaunched = false`. In production every newsletter page, form and API route returns 404 before reading the body; the palette-guide section and quiz link render only when enabled. Smoke checks this on the production target in CI and after every production deploy |
| Brevo contacts | Production reads only `BREVO_API_KEY`, which the production Worker doesn't have. Every route 404s first |
| Production Convex | Not deployed by merge, CI or Vercel (manual `npx convex deploy` only). **Note:** once merged, the next approved production Convex deploy (for any feature) carries the newsletter schema (empty tables), functions and the hourly rate-limit purge. All newsletter functions fail closed without `CONVEX_SERVER_SECRET`, which production doesn't have, and (T14.6 PR B) without `NEWSLETTER_BACKEND_ENABLED=true`, which stays unset until launch. Name this in that deploy's approval |
| Production reconciliation | The production Worker gets no Cron Trigger (config and test). `scheduled()` does nothing without the reconcile token, and the route 404s |
| Production credentials | None needed |
| Unfinished functionality exposed | Not in production. Previews (Cloudflare staging, Vercel preview deployments) show the newsletter pages; without `CONVEX_SERVER_SECRET` their API answers 503 and writes nothing. The production Worker's only secret is `CONVEX_PROD_URL` (checked 2026-12-10) |
| Analytics and consent | No analytics or consent file changed |
| Deploys triggered by merge | CI only. Production deploy is the manual, approved `cloudflare-production` workflow. Staging auto-deploy is off (`CLOUDFLARE_STAGING_AUTO_DEPLOY` unset). Vercel (rollback) builds `main` as production: newsletter 404 |
| Staging deploy smoke | Fixed in `c6b3feb`: the staging workflow now expects the preview, so the next staging deploy from `main` doesn't fail |

**Merge and release procedure:**
1. Owner approves the merge.
2. Squash-merge PR #24 (no deploy happens).
3. CI on `main`.
4. Owner runs `cloudflare-production` (manual approval) for the release.
5. Verify production:
   - `/newsletter*` 404, and no newsletter on the palette guides or quiz;
   - `POST /api/newsletter/*` 404;
   - sitemap without `/newsletter`;
   - analytics still suspended;
   - shop 404s;
   - production Convex unchanged (no newsletter functions; waitlist and
     contact counts only).
6. Optionally deploy staging from `main`.

T14 starts only after this.

## 11. Production launch checklist (operational; separate from T13)

T13 delivers the subscriber foundation, production-disabled. **Nothing
below is done**, unless marked as verified on staging. Every step needs
explicit owner approval; no newsletter activation or campaign without it.

T16.5 review of every open item, with evidence and proposals:
`NEWSLETTER-READINESS.md` (2026-12-15; owner decisions 2026-12-16 in its
§0). Activation work moves to T17 (`T16-COMPLETION-REPORT.md` §4).

**Hard gates**

| # | Requirement | Status |
|---|---|---|
| 1 | DOI evidence: nonce stored only on the real click; list additions and wrong nonces never confirm | Verified on staging (steps 1–4) for `c03b935`. Re-check with the launch build |
| 2 | Re-subscription and suppression behaviour (§7), including the `c6b3feb` consent withdrawal with a real Brevo PUT (combined body, 404 handling) | Partly: steps 9–11 verified; `c6b3feb` unverified against Brevo |
| 3 | Click tracking: capture the raw `href` of a real DOI email and of a preferences link in a test send; decide per §8 | **Decided** 2026-12-16: click and open tracking off where supported. Owner test sends 2026-12-16: no campaign-level click switch; links rewritten via `sendibt3.com` with the destination and token intact; SPF, DKIM and DMARC pass. Rewriting accepted in principle. Token security review and confirmation of click recording **open** (`NEWSLETTER-READINESS.md` §2) |
| 4 | Production API IP restrictions: keep blocking on; decide how Workers' changing egress IPs are handled (per-IP approvals, fixed egress, or another approach) after a separate review | **Decided** 2026-12-16: option B, blocking on with the Worker egress address authorised (`NEWSLETTER-READINESS.md` §3). **Applied** by the owner 2026-12-16: API-key blocking on (it had been deactivated), `2a06:98c0:3600::103` authorised automatically. Verification from the deployed Worker in the deliverability test **open** |

**Configuration**

| Requirement | Status |
|---|---|
| Independent deliverability tests to separate mailboxes at Gmail, Outlook, Yahoo and iCloud where practical. Record delivery **and** inbox placement for the DOI email and a campaign test send. The three `hey+lp-test-N` contacts route to one Google Workspace mailbox and count as **one** deliverability sample | **Open**. Ordinary mail to `hey@` landed in spam. Owner's Brevo campaign test on 2026-12-16 reached the Gmail inbox at once; other mailboxes and the DOI email remain |
| Domain authentication: brevo-code and `brevo1/2._domainkey` present. Google Workspace DKIM signing is on (owner, 2026-12-16). DMARC is `p=none` with `rua=mailto:rua@dmarc.brevo.com`; review the reports for 2–4 weeks before any stricter policy (separate decision) | **Done** 2026-12-16 (Brevo test: SPF, DKIM, DMARC pass). DMARC report review after launch |
| Production API key: new key named for production, never the test key, stored only as the production Worker secret `BREVO_API_KEY`. Least privilege if Brevo offers per-resource permissions (the test key had no webhook-delete permission, so key scopes exist; review them). Test key revoked | **Open** |
| Production list "Look Palette newsletter" (not `LP TEST`) and segment "production list **and** `LP_CONSENT` = confirmed" (blocklisted excluded by Brevo) | **Open** |
| Production DOI template (tag `optin`, from `hey@lookpalette.com`, link `{{ params.DOIurl }}`) | **Open** (test template 1 exists) |
| Production webhook with its own bearer token, created by `scripts/brevo-setup.mjs`; the staging webhook deleted first | **Open** |
| Production scheduled reconciliation: Cron Trigger `*/15 * * * *` on the production Worker plus `NEWSLETTER_RECONCILE_TOKEN`; verify one scheduled run completes a real retry (not verified on staging) | **Open** |
| Production Convex: `CONVEX_SERVER_SECRET`, then the schema and functions (additive; starts the hourly rate-limit purge). From T14.6 PR B the secret and functions arrive with the form hardening; launch then needs `NEWSLETTER_BACKEND_ENABLED=true` | **Open** |
| Production Worker secrets: `NEWSLETTER_PROVIDER` unset (production defaults to Brevo), `BREVO_API_KEY`, `BREVO_NEWSLETTER_LIST_ID`, `BREVO_DOI_TEMPLATE_ID`, `NEWSLETTER_CONFIRMED_URL`, `NEWSLETTER_WEBHOOK_TOKEN`, `NEWSLETTER_RECONCILE_TOKEN`, `CONVEX_SERVER_SECRET` and `RATE_LIMIT_KEY_SECRET` (the last two set by T14.6 PR B) | **Open** |
| Confirmation and preferences URL handling: `NEWSLETTER_CONFIRMED_URL` = `https://lookpalette.com/newsletter/confirmed`; preferences links per gate 3 | **Open** |
| Privacy policy: newsletter purpose, data held (email, season, consent records), processor Brevo and its location, withdrawal, retention. Legal review | Draft `legal-review/NEWSLETTER-PRIVACY-DRAFT.md`, approved for professional review 2026-12-16. Publication **open** |
| Consent and unsubscribe: consent wording version `2026-12-09.1` reviewed; Brevo's `{{ unsubscribe }}` and a postal address that satisfies CAN-SPAM in every campaign footer (an Australian PO box isn't confirmed to; the choice is deferred until professional review; `NEWSLETTER-READINESS.md` §5); preferences link per gate 3 | **Open** |
| Pre-send gate for every campaign: zero `providerUnsubscribePending` records, a full reconciliation pass just before sending, segment definition reviewed, never the test list (§7 residual risks) | Procedure and `scripts/newsletter-presend.mjs` exist (`NEWSLETTER-READINESS.md` §6). Use at each send |
| Immediate operational alert when an opt-out can't be pushed to Brevo, through a channel that doesn't depend on Brevo (owner decision 2026-12-16; design in `T16-COMPLETION-REPORT.md` §4) | **Open** (not built) |
| Final production smoke and verification after activation; then flip `newsletterLaunched` only with approval | **Open** |
| Explicit owner approval before activation and before any campaign | Required |
