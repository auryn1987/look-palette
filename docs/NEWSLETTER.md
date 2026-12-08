# Newsletter and subscriber foundation (T13)

Status: **foundation only, not launched.** `newsletterLaunched = false` in
`src/lib/newsletter/access.ts` keeps every newsletter page, form and API route
out of production (pages and routes 404; guides and results render nothing).
No provider account, paid plan, DNS record or real email is involved yet.
Previews and local builds use a mock provider that never sends email.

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
| Free plan | 300 emails/day; contacts up to 100,000 (help centre); "Sent with Brevo" branding | 250 subscribers, 2,500 emails/month; MailerLite logo |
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
| Provider shows contact active, local `unsubscribed` | Stays unsubscribed; the opt-out is **pushed back** to the provider |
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
   Season changes sync to the provider; unsubscribing is recorded locally
   first, then pushed (retried if the provider is down).
5. **Unsubscribe in email**: Brevo's own unsubscribe link (required in every
   campaign) blocks the contact; the `unsubscribed` webhook updates Look
   Palette.

### Reconciliation (scheduled)

Webhooks are fast but not guaranteed, so a scheduled job closes the gaps:
`POST /api/newsletter/reconcile` (bearer `NEWSLETTER_RECONCILE_TOKEN`) runs
`retryPendingProviderWork`:

1. pushes local opt-outs the provider hasn't acknowledged;
2. re-sends confirmation emails whose request failed (same nonce);
3. re-issues tokens/consent attributes that didn't reach the provider;
4. re-reads the 25 least-recently-checked records (never-checked first;
   suppressed records are skipped) and applies the status rules.

Recommended schedule: every 15 minutes, which re-reads up to 2,400 records a
day, i.e. every record about daily for a list under ~2,000. Beyond that,
raise the sweep size or switch the sweep to Brevo's "contacts modified
since" listing. Every step is idempotent, and concurrent runs are safe
because of the status-version check.

How it is wired: `worker/scheduled.ts` builds the request and the Worker's
`scheduled()` handler sends it through the app itself. Enabling it needs a
Cron Trigger on the Worker (`*/15 * * * *`) and the
`NEWSLETTER_RECONCILE_TOKEN` secret. **Neither is configured yet** (a test
checks there is no trigger). Convex runs its own hourly cron to delete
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
  - Brevo click tracking rewrites links and records the destination,
    including the fragment. **Turn link tracking off** for the preferences
    link (or the campaign).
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
  - It is also the HMAC key for client IPs. If it leaks, rotate it on the
    Convex deployment and the Worker together; this also resets rate-limit
    keys.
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

## 5. Brevo dashboard setup (owner; nothing done yet)

Use **two Brevo accounts**: one for staging, one for production. They have
separate contacts, lists, keys and webhooks, so a staging test can never
email or change a production contact. Both can be on the free plan.

### 5.1 Account

1. Sign up at brevo.com with a Look Palette-owned address (for example
   hey@lookpalette.com). Choose the **Free** plan. Do not enter payment
   details.
2. Company details: Look Palette's legal name and postal address. Every
   marketing email must show it, and Brevo puts it in the footer.
3. Settings → Security: turn on two-factor authentication. Invite no other
   users.
4. Review Brevo's DPA and data-hosting statement (Legal pages), and note the
   processing location for the privacy policy.
5. Don't connect any integrations (Shopify, WordPress and so on), and don't
   import contacts. In particular, **never import the 188 waitlist addresses**.

### 5.2 Contact attributes (Contacts → Settings → Contact attributes)

Create these as **Text** attributes, named exactly as below:

| Attribute | Written by | Purpose |
|---|---|---|
| `SEASON` | Look Palette | One of the 12 slugs (for example `soft-autumn`) or `unknown`; drives segments and conditional content |
| `LP_ID` | Look Palette | Stable internal subscriber id (`sub_…`) |
| `LP_DOI_NONCE` | Look Palette, via double opt-in only | Confirmation evidence. Never edit it by hand |
| `LP_PREF_TOKEN` | Look Palette, after confirmation | Used only in the preferences link |
| `LP_CONSENT` | Look Palette, after confirmation | `confirmed` once Look Palette verified the double opt-in |

Never edit these by hand. The website will not trust manual changes, and a
manual edit can break the confirmation evidence.

### 5.3 List and segments

1. Contacts → Lists: create the folder "Look Palette" and the list
   "Newsletter". Note its numeric id (`BREVO_NEWSLETTER_LIST_ID`).
2. Contacts → Segments: create "Confirmed subscribers": list = Newsletter
   **and** `LP_CONSENT` equals `confirmed`. **Send every campaign to this
   segment, never to the whole list.** Contacts that reached the list any
   other way then receive nothing.
3. Optional, for reporting only: one segment per season (`SEASON` equals
   each slug, plus `unknown`). Campaigns don't need them; one campaign uses
   conditional content.

### 5.4 Double opt-in template (Campaigns → Templates → New template)

- Name: "Newsletter: confirm your subscription".
- Sender: the authenticated sender from §5.7 (for example "Look Palette"
  `<hey@lookpalette.com>`). Reply-to: hey@lookpalette.com.
- Subject: "Confirm your Look Palette newsletter subscription".
- Body: a short explanation and one button, "Confirm my subscription",
  whose link is exactly `{{ params.DOIurl }}`. Add the line "If you didn't
  ask for this, ignore this email and you won't hear from us." Don't add
  marketing content, images from other domains or tracking pixels.
- Activate the template and note its numeric id (`BREVO_DOI_TEMPLATE_ID`).
- **Don't** use a Brevo form's "double confirmation" option or Brevo's
  default DOI email (Brevo says the default works only for Brevo forms).
  The website calls the API with this template.

### 5.5 Confirmation URL and unsubscribe handling

- `NEWSLETTER_CONFIRMED_URL`: `https://lookpalette.com/newsletter/confirmed`
  (staging: `https://look-palette-staging.benjamin-curtain.workers.dev/newsletter/confirmed`).
  It must be https; the code refuses anything else.
- Every campaign footer needs:
  1. Brevo's unsubscribe link (`{{ unsubscribe }}`). Keep Brevo's default
     unsubscribe page or a simple confirmation page, and **don't** add a
     "resubscribe" option.
  2. "Change your season or preferences":
     `https://lookpalette.com/newsletter/preferences#t={{ contact.LP_PREF_TOKEN }}`
     with **link tracking turned off** for this link.
  3. The postal address.
- Leave Brevo's List-Unsubscribe (one-click) header on; Brevo adds it by
  default. Check a test email's headers on staging.

### 5.6 API key and webhook

1. Settings → SMTP & API → API keys: create a key named
   "look-palette-<staging|production>". If Brevo offers IP restriction,
   allow only Cloudflare Workers egress (or leave it off; Workers have no
   fixed IPs). The key goes into the Worker secret `BREVO_API_KEY`
   (production) or `BREVO_STAGING_API_KEY` (staging), and nowhere else: not
   the repo, not chat.
2. Webhook. Brevo configures webhook authentication only through its API, so
   create it with one call. I'll prepare it for you to run, or run it with
   your approval:
   ```
   POST https://api.brevo.com/v3/webhooks
   { "type": "marketing",
     "url": "https://lookpalette.com/api/newsletter/webhook",
     "events": ["unsubscribed","hardBounce","spam","listAddition","contactUpdated","contactDeleted"],
     "auth": { "type": "bearer", "token": "<NEWSLETTER_WEBHOOK_TOKEN>" },
     "description": "Look Palette newsletter" }
   ```
   Generate the token with `openssl rand -base64 48` and give each
   environment its own.
3. Don't enable transactional webhooks, inbound parsing or CRM features.

### 5.7 Sender domain and DNS

Current public DNS for `lookpalette.com` (read-only, 2026-12-09): MX
`smtp.google.com`; SPF `v=spf1 include:_spf.google.com ~all`; Google DKIM at
`google._domainkey`; **no DMARC**; no Brevo records. DNS is at Cloudflare.

Senders & IP → Domains → Add `lookpalette.com`, choose **Authenticate
manually**, and add the records Brevo shows. The values are
account-specific; copy them exactly.

| Type | Name | Value | Effect on Google Workspace |
|---|---|---|---|
| TXT | `@` | `brevo-code:<value>` | None (a separate TXT; leave the SPF and Google site-verification records untouched) |
| CNAME | `brevo1._domainkey` | as shown | None (different DKIM selector from `google._domainkey`) |
| CNAME | `brevo2._domainkey` | as shown | None |
| TXT | `_dmarc` | `v=DMARC1; p=none; rua=mailto:<reports address>` | Applies to Workspace mail too, but `p=none` only reports |

- In Cloudflare set the CNAMEs to **DNS only** (grey cloud). Proxying breaks
  DKIM.
- Don't change the SPF record. Brevo signs with DKIM and uses its own return
  path, so it needs no SPF include.
- If Brevo's automatic flow offers to **replace** a DMARC record, decline.
  Add the `p=none` record above by hand.
- After two to four weeks of clean DMARC reports (Google and Brevo both
  aligned), consider `p=quarantine`. That's a separate decision.
- Alternative: send from a subdomain (`news.lookpalette.com`) to keep
  marketing reputation apart from Workspace mail. It needs the same records
  under the subdomain, plus MX or a reply-to for replies. The website code
  doesn't change either way.
- Staging can use the same domain authentication, as a second Brevo account
  authenticating the same domain with its own `brevo-code` and DKIM
  selectors (check for name clashes), or it can send from Brevo's default
  shared domain for test messages to owner addresses only.

### 5.8 Secrets per environment (Worker secrets via `npx wrangler secret put`)

| Secret | Staging Worker | Production Worker | Also on |
|---|---|---|---|
| `CONVEX_SERVER_SECRET` | dev value | prod value | the matching Convex deployment (`npx convex env set`) |
| `BREVO_STAGING_API_KEY` / `BREVO_API_KEY` | staging key | production key | none |
| `BREVO_NEWSLETTER_LIST_ID`, `BREVO_DOI_TEMPLATE_ID` | staging ids | production ids | none |
| `NEWSLETTER_CONFIRMED_URL` | staging URL | production URL | none |
| `NEWSLETTER_WEBHOOK_TOKEN` | own value | own value | the Brevo webhook |
| `NEWSLETTER_RECONCILE_TOKEN` | own value | own value | none (the cron uses it internally) |
| `NEWSLETTER_PROVIDER` | `brevo` only during the real-provider test | unset (defaults to `brevo`) | none |

## 6. Controlled staging test with real Brevo (needs approval)

Preconditions: the staging Brevo account (§5), the PR #24 build deployed to
the staging Worker, the dev Convex deployment holding the newsletter
functions and `CONVEX_SERVER_SECRET`, and a list of **test addresses you
authorise** (your own inboxes or plus-addresses). No other address is used,
and the only emails sent are confirmation emails and one test campaign to
the "Confirmed subscribers" segment.

| # | Step | Expected |
|---|---|---|
| 1 | Sign up address A (season Soft Autumn) | 202; one confirmation email; Convex `pending` with a nonce; Brevo contact absent or not on the list |
| 2 | Before clicking, add A to the list by hand in Brevo, then call reconcile | A stays `pending` (no nonce). Afterwards, remove A from the list |
| 3 | Click the confirmation link | Redirect to `/newsletter/confirmed`; webhook → `subscribed`; Brevo shows `LP_DOI_NONCE`, `LP_PREF_TOKEN`, `LP_CONSENT=confirmed` |
| 4 | **Verify:** does Brevo store DOI attributes only on click? Repeat step 1 for an address B that already exists in Brevo, and inspect before clicking | `LP_DOI_NONCE` is not set before the click. If it is, stop: the evidence model needs changing |
| 5 | Sign up A again | Same 202; no email (already subscribed) |
| 6 | Request 4 sign-ups for address C | At most 3 emails |
| 7 | Send one test campaign to the segment with the `SEASON` conditional section | Correct seasonal section; `{% elif %}` renders (else switch to separate `if` blocks); List-Unsubscribe header present |
| 8 | Open the preferences link; change the season | Convex and Brevo `SEASON` updated; the token isn't visible in requests or logs |
| 9 | Unsubscribe A with Brevo's link | Webhook → `unsubscribed`; Brevo blocklisted |
| 10 | Re-activate A in the Brevo dashboard, run reconcile | Look Palette pushes the opt-out back (blocked again) |
| 11 | Sign up A again and confirm | **Verify** whether Brevo's DOI lifts the blocklist; if it doesn't, document the manual path |
| 12 | Webhook with a wrong token / unknown address | 401 / 200 with no Brevo API call |
| 13 | Run the Worker `scheduled()` locally (`wrangler dev --test-scheduled`) | The reconcile route runs |
| 14 | Clean up | Delete the test contacts in staging Brevo and the dev Convex test records |

## 7. Release checklist (production, needs approval at each step)

1. Owner: production Brevo account and configuration (§5), and DNS records
   added and verified in Brevo.
2. Staging test (§6) passed, including the two **Verify** steps.
3. Privacy policy: add the newsletter (purpose; data held: email, season,
   consent records; processor and location; withdrawal; retention), with
   legal review. Draft wording is in PR #24.
4. Convex production: set `CONVEX_SERVER_SECRET`, then deploy the schema and
   functions. This is additive: existing tables are untouched, and the hourly
   rate-limit cron starts.
5. Worker secrets (§5.8) and the Cron Trigger `*/15 * * * *` on the
   production Worker.
6. Flip `newsletterLaunched`, update smoke expectations, and release with the
   usual production verification.
7. Before the first campaign: send to the "Confirmed subscribers" segment
   only, with link tracking off for the preferences link.
