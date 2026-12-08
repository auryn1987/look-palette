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
  `providerSubscriberId` (stored, never relied on); retry flags
  `providerConfirmationPending` / `providerUnsubscribePending`;
  `preferenceTokenHash`; `appAccountId` / `appAccountLinkedAt` (future app).
- **`subscriberEvents`**: append-only history: `consent_requested`
  (purpose, wording version, source, season), `consent_confirmed`,
  `unsubscribed`, `suppressed` (reason), `season_updated`,
  `app_account_linked`.
- **`rateLimits`**: fixed-window counters keyed by an HMAC of the client IP
  (raw IPs are never stored).

### Status rules (`convex/newsletterModel.ts`)

| Event | Effect |
|---|---|
| Signup, new address | `pending`, confirmation email requested |
| Signup, `pending` or `unsubscribed` | New consent request, back to `pending`, new confirmation email (max 3 per hour per address) |
| Signup, `subscribed` | Nothing (season and status unchanged) |
| Signup, `suppressed` | Nothing |
| Provider shows contact active, local `pending` | `subscribed` (double opt-in confirmed) |
| Provider shows contact active, local `unsubscribed` | Stays unsubscribed; the opt-out is **pushed back** to the provider |
| Provider blocked: unsubscribe | `unsubscribed` (a pending re-signup stays pending) |
| Provider blocked: hard bounce or spam complaint | `suppressed`, permanently |
| Contact missing from provider, local `subscribed` | `unsubscribed` (`provider_removed`) |
| Address unknown to Look Palette | Ignored (the provider never creates subscribers) |

Outbound calls can only request double opt-in, update the `SEASON`
attribute of a confirmed subscriber, or unsubscribe. There is no subscribe,
resubscribe or unblock operation, and a test asserts no request body ever
carries `emailBlacklisted: false` or list additions. So synchronisation can
never override a provider unsubscribe or suppression.

### Flows

1. **Signup** (`POST /api/newsletter/subscribe`): validate, then the Convex
   mutation applies the rate limits and the rules above. When appropriate, the
   server asks the provider for a double opt-in email, passing `SEASON`,
   `LP_ID` and a fresh preferences token (`LP_PREF_TOKEN`; only its SHA-256 is
   stored). The answer is always 202 with the same text and at least 900 ms.
   If the provider call fails, the signup is kept and retried.
2. **Confirmation**: the person clicks the provider's link and lands on
   `/newsletter/confirmed` (static, records nothing). Brevo's `listAddition`
   webhook triggers a read of the contact; active means `subscribed`.
3. **Preferences**: newsletter emails link to
   `/newsletter/preferences#t={{ contact.LP_PREF_TOKEN }}`. The token is in
   the fragment (never sent to servers or in Referer) and posted in a JSON
   body. Season changes sync to the provider; unsubscribing is recorded
   locally first, then pushed (retried if the provider is down).
4. **Unsubscribe in email**: the provider's own unsubscribe link (required in
   every campaign) blocks the contact; the `unsubscribe` webhook updates Look
   Palette.
5. **Retries**: `POST /api/newsletter/reconcile` (bearer token) re-sends
   failed confirmation requests and pushes pending opt-outs. It needs a
   scheduler before launch (see blockers).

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

## 4. Security

- Provider keys exist only on the server (`BREVO_API_KEY` in production,
  `BREVO_STAGING_API_KEY` elsewhere; a staging key equal to the production key
  is refused). The client bundle contains no keys or Convex URLs (build scan).
- Every newsletter Convex function requires `CONVEX_SERVER_SECRET`
  (≥ 32 characters, constant-time check, fails closed). This implements the
  design in `docs/BACKEND-SECURITY.md` for the new functions; the existing
  waitlist and contact mutations are unchanged.
- Persistent rate limits in Convex: 5 signups per client per 15 minutes, 200
  signups per hour in total, 3 confirmation emails per address per hour, 20
  preference actions per client per 15 minutes.
- Enumeration: identical status, body and minimum timing for every accepted
  signup; preference-token lookups return one 404 for malformed and unknown
  tokens; the preferences page shows only a masked address.
- Browser routes accept only same-origin `application/json` (no CORS), with a
  4 KB body cap. Webhook body cap 64 KB, at most 50 events.
- Environment isolation: per-deployment server secrets, per-environment
  provider keys and webhook tokens, and the existing Convex URL isolation.
- Known and accepted: a production build contains an unlinked, hashed client
  chunk with the newsletter form text (no page references it). It holds no
  secrets.

## 5. Owner configuration needed (nothing done yet)

Brevo (separate staging and production accounts, or at least separate keys
and lists):

1. Create the account; review the DPA, data location and plan.
2. Contact attributes: `SEASON` (text), `LP_ID` (text), `LP_PREF_TOKEN` (text).
3. A list "Look Palette newsletter" (note its id).
4. A double opt-in template using `{{ params.DOIurl }}` (note its id).
5. API key (restricted if possible).
6. Marketing webhook to `https://lookpalette.com/api/newsletter/webhook` for
   `unsubscribed`, `hardBounce`, `spam`, `listAddition`, `contactUpdated`,
   `contactDeleted`, with bearer auth = `NEWSLETTER_WEBHOOK_TOKEN`. Brevo
   configures webhook auth through its API, not the dashboard.
7. Sender and domain authentication (below).
8. Campaign footer: the Brevo unsubscribe link plus
   `https://lookpalette.com/newsletter/preferences#t={{ contact.LP_PREF_TOKEN }}`.

Secrets per environment (Cloudflare Worker secrets; never in the repo):
`CONVEX_SERVER_SECRET` (also on the matching Convex deployment),
`BREVO_API_KEY` / `BREVO_STAGING_API_KEY`, `BREVO_NEWSLETTER_LIST_ID`,
`BREVO_DOI_TEMPLATE_ID`, `NEWSLETTER_CONFIRMED_URL`,
`NEWSLETTER_WEBHOOK_TOKEN`, `NEWSLETTER_RECONCILE_TOKEN`, and on staging
`NEWSLETTER_PROVIDER=brevo` only when testing against Brevo.

### Sender domain (read-only review, 2026-12-09)

Current public DNS for `lookpalette.com`: MX `smtp.google.com`; SPF
`v=spf1 include:_spf.google.com ~all`; Google DKIM at `google._domainkey`;
**no DMARC record**; no Brevo records.

Brevo needs a `brevo-code:` TXT at the apex, DKIM (`brevo1._domainkey` and
`brevo2._domainkey` CNAMEs) and a DMARC record. These are new records and do
not change Google Workspace's MX, SPF or DKIM. Recommendations:

- Add DMARC at `_dmarc.lookpalette.com` starting at `p=none` with reporting,
  since it applies to Google Workspace mail too. Do not let Brevo replace a
  DMARC record automatically (its flow offers to).
- Consider sending from a subdomain (for example `news.lookpalette.com`) to
  keep marketing reputation apart from Workspace mail.
- Brevo does not need an SPF include. Leave the existing SPF record unchanged.

## 6. Release checklist (production, needs approval at each step)

1. Owner: provider account, configuration and DNS above; staging tested with
   real confirmation emails to the owner's own addresses only.
2. Verify on staging with Brevo: double opt-in, the `elif` template, the
   webhook bearer token, blocklist behaviour on re-signup, and that the
   one-click unsubscribe header is present.
3. Privacy policy: add the newsletter (purpose, data held: email, season,
   consent records; processor and location; withdrawal; retention), with
   legal review. Draft wording is in the PR description.
4. Scheduler for `/api/newsletter/reconcile` (for example a Cloudflare cron
   trigger), plus monitoring of webhook failures.
5. Deploy the Convex schema and functions to production with the secret set
   first (additive, no change to existing data).
6. Flip `newsletterLaunched`, update smoke expectations, and release with the
   usual production verification.
