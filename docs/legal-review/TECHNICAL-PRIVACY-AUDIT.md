# Technical privacy audit (Phase A)

Prepared 2026-12-11 against `main` at `82205e1`, with
production then running `fabbe52`. **Update (same day):** the owner's approved
production deploy of `82205e1` (T14.2) completed at 00:46 UTC during the audit.
A diff of `fabbe52`..`82205e1` shows no privacy-relevant change (layout and
copy only), and a re-probe of `82205e1` gave identical results; read
"production" below as either revision. Read-only: no form was submitted, no Convex table was read, no
dashboard was changed, and no email was sent. Labels are explained in
`README.md`.

## 1. Architecture in one page

```
Browser ──HTTPS──> Cloudflare (zone lookpalette.com, Worker "look-palette")
   │                    │  static pages and assets; /api/contact and /api/subscribe
   │                    └──HTTPS──> Convex (production deployment): tables waitlist, contactMessages
   │
   ├─ self-assessment, colour picker, share, PNG download: run in the browser only
   └─ local storage / session storage (see COOKIE-AND-STORAGE-INVENTORY.md)

Email to hey@lookpalette.com ──> Google Workspace (MX smtp.google.com)
Rollback: Vercel project "look-palette" still builds main as production (look-palette.vercel.app)
```

- **Hosting:** Cloudflare Workers since 2026-12-06 (`docs/CLOUDFLARE.md`).
  Request logs are off (`invocationLogs: false`); only `console` output is
  kept, and the app logs only Convex failures (`cloudflare.config.ts`,
  `src/lib/convex-server.ts`). Verified (code).
- **Backend:** Convex. Production holds only `waitlist` and `contactMessages`
  and only the `waitlist:subscribe` and `contact:submit` functions.
  Documented (checked 2026-12-10, `docs/NEWSLETTER.md` header); not
  re-checked, to avoid reading production.
- **No user accounts.** `/signin`, `/signup`, `/dashboard` and
  `/auth/callback` are static "not available" pages. Verified (code).
- **No payments, orders or deliveries** anywhere in the code. Verified
  (code: no payment SDK, no checkout route, `src/app/api` has only `contact`,
  `subscribe` and `newsletter/*`).
- **Fonts and images are self-hosted.** No Google Fonts, CDN or embed.
  Verified (production probe: zero third-party requests).

## 2. What is live, preview-only, disabled or planned

| Capability | Production (lookpalette.com) | Staging / previews | Evidence |
|---|---|---|---|
| Palette guides (12), FAQ, About, Blog (1 published guide) | **Enabled** | Enabled (draft articles visible) | Production probe; `src/lib/blog/articles.ts` |
| Seasonal colour self-assessment, optional saved progress | **Enabled**, tracker-free | Enabled | Probe; `src/components/season-quiz/*` |
| Image colour picker | **Enabled** | Enabled | Probe; `src/components/image-color-picker.tsx` |
| Palette share (Web Share / copy link) and PNG download | **Enabled** | Enabled | `src/components/palette-actions.tsx` |
| Shopping launch waitlist ("Notify me") | **Enabled** (home, assessment landing, footer) | Enabled, writes to the dev Convex deployment | `src/components/early-access-form.tsx`; `docs/DEPLOYMENT.md` |
| Contact form | **Enabled** | Enabled, dev Convex | `src/components/contact-form.tsx` |
| Consent banner and "Privacy choices" | **Not rendered** (`consentMode` `off`) | Rendered but **inert**: no vendor ever loads | `src/lib/app-environment.ts` `getConsentMode`; probe found no banner |
| GA4, Microsoft Clarity, Meta Pixel | **Suspended** (`analyticsSuspended = true`); code and account ids remain | Never load (`inert`) | `src/lib/app-environment.ts`; `src/components/consent/vendors.ts`; probe |
| Newsletter (pages, API, Brevo) | **Disabled**: pages 404, API 404/405, no Brevo key, no Cron Trigger, no Convex schema | Enabled with a mock provider; API answers 503 without `CONVEX_SERVER_SECRET` | `src/lib/newsletter/access.ts`; probe (`/newsletter` 404); `docs/NEWSLETTER.md` |
| Shop Your Palette | **Disabled**: all `/shop` routes 404 | Preview prototype, synthetic data, no retailer links | `src/lib/shop/access.ts`; probe (`/shop` 404) |
| Channel3, affiliate links | **Not implemented** | Not implemented | `docs/CHANNEL3-READINESS.md`; enquiry sent 2026-12-05, awaiting answer |
| Paid-AI photo analysis | **No route**; dead code kept with a test proving no caller | Same | `tests/photo-analysis-disabled.test.ts` |
| Accounts, payments, orders, delivery, returns | **Not implemented** | Not implemented | Code search |
| Premium features | **Not planned in code** | — | — |

**Production probe, 2026-12-11** (Chromium, desktop 1280 px and mobile
390 px; pages `/`, `/palettes/soft-summer`, the same with
`?from=assessment`, `/tools/seasonal-color-analysis`, the quiz,
`/tools/color-picker`, `/contact`, `/privacy-policy`, `/blog`, `/faq`, and
`/?utm_source=probe&utm_medium=audit`):

- cookies: **none**, desktop or mobile;
- requests to any host other than lookpalette.com, including
  `/cdn-cgi/*`: **none**;
- globals `gtag`, `dataLayer`, `fbq`, `_fbq`, `clarity`: **none**;
- local storage: **empty** on every page;
- session storage: **empty**, except `look-palette-utms` after the
  UTM-tagged URL (see §4.3);
- consent banner and "Privacy choices" control: **absent**.

A plain `curl` of the HTML found no `Set-Cookie` header on any page and
`strict-transport-security: max-age=63072000`.

## 3. Data inventory

One block per data category. "Retention" says *unknown* wherever no
mechanism exists in code or documentation; no period is invented.

### 3.1 Shopping launch waitlist

| Field | Finding |
|---|---|
| Data | Email address (lower-cased); `source` (which form: `home`, `footer`, `seasonal-analysis-footer`); optional `utmSource`, `utmMedium`, `utmCampaign`, `utmContent` from the page address; Convex's automatic `_creationTime` and `_id` |
| Collection source | "Notify me" forms on `/`, `/tools/seasonal-color-analysis` and the footer of other pages → `POST /api/subscribe` |
| Purpose (as stated at collection) | "we'll let you know when seasonal shopping is ready to try" / "we'll email you when they're ready to try". No other purpose is stated |
| Required or optional | Optional; the forms say joining is not needed for the free tools |
| Processing | Browser → Cloudflare Worker → Convex mutation `waitlist:subscribe` |
| Storage | Convex production, table `waitlist`. Region **unverified** (see §7) |
| Recipients | Cloudflare (transit), Convex (storage). No email provider: nothing is sent on signup |
| Retention | **Unknown: no deletion mechanism.** Records persist until deleted by hand |
| Deletion | None in code. Only manually through the Convex dashboard (unverified procedure) |
| User controls | None self-service. No unsubscribe exists because no email has been sent |
| Production status | Enabled. 188 records at the last count (2026-12-10, documented; not re-counted) |
| Evidence | `src/components/early-access-form.tsx`, `src/app/api/subscribe/route.ts`, `convex/waitlist.ts`, `convex/schema.ts` |

### 3.2 Contact form messages

| Field | Finding |
|---|---|
| Data | First name, last name, email, message (10–1,000 characters); `_creationTime`, `_id` |
| Collection source | `/contact` → `POST /api/contact` |
| Purpose | Implied: to reply ("we will get back to you"). No purpose statement or privacy link at the form |
| Required or optional | All four fields required to use the form; using the form is optional (email `hey@lookpalette.com` is the alternative) |
| Processing | Browser → Worker → Convex mutation `contact:submit` |
| Storage | Convex production, table `contactMessages` |
| Recipients | Cloudflare, Convex. **No notification email is sent**; nothing in code forwards the message |
| Retention | **Unknown: no deletion mechanism** |
| Deletion | Manual (Convex dashboard), unverified procedure |
| User controls | None self-service |
| Production status | Enabled. 26 records at the last count (2026-12-10, documented) |
| Evidence | `src/components/contact-form.tsx`, `src/app/api/contact/route.ts`, `convex/contact.ts` |

**Owner-confirmed (2026-12-11):** messages are reviewed manually in the
Convex dashboard, and replies, where needed, are sent from Google Workspace.
The 26 production records are 25 spam submissions and 1 test submission by
the owner; there has been no genuine enquiry. No waitlist or contact record
has been exported.

### 3.3 Email sent directly to hey@lookpalette.com

| Field | Finding |
|---|---|
| Data | Whatever the sender includes, plus email headers |
| Storage | Google Workspace mailbox (MX `smtp.google.com`, documented in release notes) |
| Retention, access, deletion | **Owner-confirmed:** no automatic retention policy; mail is deleted manually. The mailbox receives mail and is monitored. Access is the owner's Workspace account |
| Status | Enabled; the only public contact address (enforced by `tests/public-content.test.ts`) |

### 3.4 IP address and request metadata

| Field | Finding |
|---|---|
| Data | IP address, user agent, requested URL (including query, e.g. `?from=assessment`, UTM parameters), referrer, TLS and timing data |
| Processing | Cloudflare edge and Worker on every request. The app reads the IP only in `/api/contact` and `/api/subscribe`, for rate limiting |
| Storage by Look Palette | **None.** The IP is a key in an in-memory `Map` inside one Worker isolate (5 signups or 3 messages per 15 minutes), never written to Convex or logged. Verified (code: `src/lib/client-ip.ts`, the two routes) |
| Storage by Cloudflare | Cloudflare's own edge, security and analytics processing is outside the app. Worker invocation (request) logs are **off** (§12). Security cookies and zone analytics: see §12 |
| Status | Enabled (inherent in serving a website) |

### 3.5 Server and error logs

| Field | Finding |
|---|---|
| Data | `console.error` from `logConvexError`: a fixed label, error name and message, the Convex host and the environment. No request body, email or IP is passed to it |
| Storage | Cloudflare Workers Logs (observability on, invocation logs off, 100% sampling, persisted, no Logpush, no tail consumers). Retention **7 days** (Cloudflare documents 7 days for Workers Logs on Free and Paid). See §12 |
| Residual risk | An error *message* from a network or Convex failure is logged verbatim. Field values are not interpolated by this app's code, so no personal data is expected, but this is not enforced the way the newsletter's `redactForLog` is. Low |
| Error reporting service | **None** (no Sentry or similar). Verified (code) |

### 3.6 Self-assessment answers and results

| Field | Finding |
|---|---|
| Data | Answers about natural colouring (hair, eyes, skin, veins, reactions to colour sets), the computed suggestion |
| Processing | **Browser only.** Scoring is pure TypeScript (`src/lib/assessment/`); no `fetch` exists in the quiz code (code search: the only `fetch` calls in `src/` are the contact, waitlist and newsletter forms) |
| Leaves the browser? | **Answers: no.** **The suggested season: only as part of a page address if the visitor follows the result link** (`/palettes/<season>?from=assessment`), which Cloudflare receives like any page request. No answers are in any URL (T6 design; `paletteGuidePath`) |
| Analytics | None in production (suspended). Even when analytics return, the quiz route and the page directly after it never load them (`src/lib/analytics-routes.ts`, `TrackerFreeGuard`, consent manager) |
| Storage | Only if "Save progress on this device" is ticked (off by default): local storage key `look-palette:assessment` holding mode, answers, question path and position. Results are not stored; they are recomputed |
| Deletion | Unticking the box, "Delete saved answers", "Start over" while saving, or clearing site data. Verified (code: `toggleSaving`, `deleteSaved`, `startOver`) |
| Sharing | Share and Download use the palette guide, not the result: the shared URL is the plain guide URL, the PNG is the guide's palette. Nothing personal is shared |
| Status | Enabled |

Sensitivity note: self-described skin colouring could be argued to reveal
racial or ethnic origin, which is "sensitive information" under the Privacy
Act 1988 and may be special-category data elsewhere. It is not collected
today, which is a reason to keep it that way. **[LEGAL]** before any
feature stores or transmits answers.

### 3.7 Colour picker images and colours

| Field | Finding |
|---|---|
| Data | An image file the visitor selects; sampled colours (hex) |
| Processing | **Browser only.** `URL.createObjectURL(file)` → `Image` → `<canvas>` → `getImageData`. No `fetch`, upload or storage call exists in the component |
| EXIF / metadata | Not read by the app. Drawing to a canvas discards file metadata; the original file object stays in browser memory only |
| Retention | Not kept between sessions. Nothing is written to storage |
| Reset | Clears the canvas, colours and messages. **The object URL is not revoked** (on reset or on choosing a new image), so the image data can remain in that tab's memory until the tab is closed or reloaded. Local only; not a disclosure, but wording must not claim Reset erases the file from memory |
| Copy | `navigator.clipboard.writeText` of hex values, on request only |
| Status | Enabled |

### 3.8 Palette share links and PNG downloads (palette guides)

Browser-generated PNG (`canvas.toBlob`, object URL revoked after the
download starts); share uses the operating system's share sheet or the
clipboard with the plain guide URL. Nothing is sent to Look Palette.
Verified (code: `src/components/palette-actions.tsx`). The share target
(apps the visitor chooses) receives the URL, at the visitor's direction.

### 3.9 Browser storage and cookies

See `COOKIE-AND-STORAGE-INVENTORY.md`. No cookies were observed for ordinary visits; Cloudflare may set short-lived security cookies during bot checks or challenges (§12).

### 3.10 Analytics and advertising identifiers

| Item | Production | Evidence |
|---|---|---|
| GA4 `G-VH7XSDP7VY`, Clarity `yb7mjs8mzh`, Meta Pixel `930663906200948` | **Not loaded since 2026-12-03** (suspended). The ids remain in code and the vendor accounts still exist | `src/components/consent/vendors.ts`; `docs/PRIVACY-REVIEW.md` |
| Historical data at those vendors | Before 2026-12-03 the live site loaded all three (since before v1.0). **Owner-confirmed:** GA4 data retention is set to **2 months** (this limits event-level data in explorations; Google states standard aggregated reports are not affected); the Clarity project and the Meta dataset are **retained**, with their historical retention not yet verified. See §12.5 |
| Impact (affiliate network) | A `<meta name="impact-site-verification">` tag is on every page. It is inert (no script, no request) and indicates an Impact.com account or application. Its status is **unverified** | `src/app/layout.tsx` |

### 3.11 Rate-limiting records

- Waitlist and contact: in-memory only, per Worker isolate (above). No
  record persists. **T14.6 PR B (not yet deployed)** moves them to Convex
  `rateLimits` (HMAC-keyed IP with a Worker-only key, contact-message
  fingerprints), deleted by the same hourly job; see
  `docs/BACKEND-SECURITY.md`.
- Newsletter (disabled; dev only): Convex `rateLimits` with HMAC-keyed IP
  (IPv6 /64), deleted hourly two hours after the window
  (`convex/crons.ts`, `convex/rateLimits.ts` `purgeExpired`).
  Not deployed to production.

### 3.12 Webhooks and third-party integrations

No production webhook exists. The Brevo webhook was staging-only and the
owner deleted it (2026-12-10, documented). Social media icons are plain
links (`rel="noreferrer"`, new tab); no embeds or SDKs. Verified (code,
probe).

## 4. Contact and waitlist (brief §4.2)

1. **Fields:** §3.1 and §3.2.
2. **IP and metadata retained?** No by the app (§3.4). Convex stores a
   creation timestamp automatically.
3. **Validation:** email pattern, lengths (names ≤ 50, message 10–1,000,
   UTM ≤ 250, source ≤ 100) in Convex (`convex/validation.ts`). Rate limit
   in memory only (weak; documented in `docs/BACKEND-SECURITY.md`).
4. **Database:** Convex production, as above.
5. **Retention and deletion:** none (§8).
6. **Administrative access:** whoever has access to the Convex team
   (dashboard) and the deploy key. **Unverified** who that is **[OWNER]**.
7. **External actions on submission:** none. No email, webhook or analytics
   event. (`early-access-form.tsx` calls `gtag`/`fbq` only if they exist,
   which they do not in production.)
8. **Signup wording:** "Optional: leave your email and we'll let you know
   when seasonal shopping is ready to try" (home); "This list is for Look
   Palette's upcoming seasonal shopping features: we'll email you when
   they're ready to try" (assessment landing); "Optional: hear when Look
   Palette's upcoming seasonal shopping features are ready to try"
   (footer). **No link to the Privacy Policy at any form**, and no
   collection notice.
9. **Purpose limitation:** the code uses waitlist records for nothing.
   `docs/NEWSLETTER.md` §3 states they will not be migrated to the
   newsletter and a test enforces that newsletter code never touches the
   table. Joining the waitlist is **not** consent to a newsletter.
10. **Already-subscribed response:** the API tells the caller whether an
    address is already on the list ("You're already on the early access
    list."), which lets anyone test whether an address signed up
    (documented in `docs/BACKEND-SECURITY.md`).
11. **UTM capture:** any page with the form saves UTM parameters from the
    address to session storage on load (not on submit), and sends them with
    a signup. They are campaign labels, not identifiers, but they are stored
    against the email address and the policy should say so.

Owner clarifications needed: how messages are read and answered, who has
dashboard access, what will be sent to the waitlist at launch (one
announcement, or more), and whether any waitlist or contact data has been
exported or copied elsewhere. See `OWNER-DECISIONS.md`.

## 5. Assessment (brief §4.3) — summary of confirmations

| Question | Answer | Evidence |
|---|---|---|
| Where are questions and answers processed? | In the browser | `src/lib/assessment/score.ts` (pure), `season-quiz.tsx` |
| Do answers leave the browser? | No | No network call in quiz code |
| Do results leave the browser? | Only the suggested season slug, in the address of the guide page if the visitor follows the result link | `result-step.tsx` line 83, `paletteGuidePath(slug, { fromAssessment: true })` |
| Sent to analytics? | No. Suspended in production; and permanently excluded on the quiz and its continuation page | `analytics-routes.ts`, `tracker-free-guard.tsx`, `consent-manager.tsx` |
| Routes deliberately prevent tracking? | Yes: tracker-free document check, full-page-load exits, continuation detection | same |
| Progress stored locally? Optional? | Yes, only when ticked; off by default | `saved-progress.ts` |
| Data on the device | `{version, mode, answers, path, index}` | `saved-progress.ts` |
| Clearing | Untick, "Delete saved answers", "Start over" while saving, or clear site data | `season-quiz.tsx` |
| Does sharing expose personal results? | No; share and download use the generic guide | `palette-actions.tsx` |

Existing disclosures on the site are accurate today: "Your answers stay in
your browser. Nothing is uploaded and no account or email is needed." (quiz
intro), and the FAQ "What happens to my answers?". The published Privacy
Policy clause 10(d) is **not** accurate (it says analytics may record the
assessment page). Disclaimer in use (`ASSESSMENT_DISCLAIMER`): "This is an
educational self-assessment, not a definitive color analysis. Lighting,
screen settings and personal observations can affect your results…".

## 6. Colour picker (brief §4.4) — summary

| Question | Answer |
|---|---|
| Processed entirely in the browser? | Yes (canvas) |
| Uploaded to a server? | No. The page and FAQ use the word "Upload" for choosing a file; consider "Choose an image" in a later copy change, since "upload" implies a server |
| Image or colours transmitted? | No |
| Retained between sessions? | No |
| EXIF processed or transmitted? | Not read, not transmitted |
| Reset | Clears the display and colours; the file stays in tab memory until the tab is closed (object URL not revoked) |
| Palettes and downloads local? | Yes. The picker copies values to the clipboard on request; it has no download |

Claim boundary: say "processed on your device and not sent to us", not
"completely private" or "anonymous". Browser extensions, the operating
system and the browser vendor are outside Look Palette's control.

## 7. Infrastructure and service providers (brief §4.6)

| Provider | Service | Status | Data it receives today | Location | Terms / DPA | Owner confirmation |
|---|---|---|---|---|---|---|
| Cloudflare | DNS, CDN, TLS, security, Workers hosting, Workers Logs, Network Error Logging; Web Analytics (RUM) site configured but suppressed (§12) | **Active** | Every request (IP, headers, URL); form bodies in transit; application error logs (7 days); NEL failure reports from browsers | Global edge; Cloudflare is US-headquartered. No residency guarantee inferred from the Melbourne edge | Cloudflare Customer DPA applies to self-serve plans (not re-read here) | Bot Fight Mode (API permission error, §12) |
| Convex | Database and functions | **Active** | Waitlist and contact records | **United States (US East)**: owner-confirmed in the dashboard, 2026-12-11. Consistent with the production URL having no region label. Not independently verified | Convex terms and DPA not reviewed | Resolved: region US East; **no backups configured** (owner-confirmed) |
| Google Workspace | Email for `hey@lookpalette.com`; replies to contact messages | **Active** | Emails people send; replies | Not verified (Google's terms) | Google Workspace data processing terms (not reviewed) | Resolved: monitored; manual deletion (owner-confirmed) |
| Vercel | Former host; **rollback target** until at least 2026-12-20 | **Active but not serving lookpalette.com.** `look-palette.vercel.app` answers 200 with the current site (`Server: Vercel`). Vercel's Production environment has `CONVEX_PROD_URL` set (verified 2026-12-11 with `vercel env ls`, names and scopes only), so its forms are configured to write to production. Per-deployment URLs redirect to Vercel sign-in (Standard Protection) | Requests to `*.vercel.app` only | US-headquartered; edge region `syd1` observed | Vercel DPA (not reviewed). Hobby plan is non-commercial | **Keep or retire after 2026-12-20?** |
| Brevo | Newsletter provider (chosen) | **Not used in production.** Account exists with authenticated domain, sender, attributes, a test list with 3 blocklisted test contacts (owner's addresses) | None from visitors | France-headquartered; data location **unverified** (`docs/NEWSLETTER.md` §1) | Not reviewed | Before newsletter launch |
| Google Analytics 4 | Analytics | **Suspended** | None since 2026-12-03 | US | Google terms | Retention, Google signals, deletion of historical data |
| Microsoft Clarity | Session replay | **Suspended** | None since 2026-12-03 | US | Microsoft terms | Project retention / deletion |
| Meta Pixel | Ad measurement | **Suspended** | None since 2026-12-03 | US | Meta Business Tools terms | Historical data |
| Channel3 | Product data API | **Not integrated**; enquiry sent 2026-12-05, awaiting written answers | None | — | Publisher Terms (effective 2026-11-02) noted in `docs/CHANNEL3-READINESS.md` | Before shopping |
| Impact.com | Affiliate network | **Unknown**: site-verification meta tag only | None | — | — | **Is there an account? Active?** |
| Social networks (Facebook, Instagram, X, Bluesky, Threads, YouTube, TikTok) | Profile links in the footer | Links only | Nothing until the visitor clicks | — | Their own policies | Accounts are Look Palette's? |
| GitHub | Source code and CI | Active | No visitor data | — | — | — |
| OpenAI | (Former photo analysis) | **No route; key must not be configured** | None | — | — | — |

## 8. Newsletter foundation (brief §4.7)

Implemented in T13 and **production-disabled**. Everything below applies to
previews and the future launch, not to lookpalette.com today. Source:
`docs/NEWSLETTER.md` and `convex/newsletter*.ts`, `src/lib/newsletter/*`.

| Topic | Implemented behaviour |
|---|---|
| Double opt-in | Brevo DOI email; confirmation proven by a per-request nonce (`LP_DOI_NONCE`) seen on the contact; imports and list additions never confirm |
| Data held (Convex) | `subscribers`: internal id, email, season (or `unknown`), status, consent purpose/version/source/timestamps, nonce, provider ids, pending flags, SHA-256 of the preferences token, optional future app-account link. `subscriberEvents`: append-only history (consent requested/confirmed with evidence, unsubscribed, suppressed with reason, season updated, app account linked) |
| Data held (Brevo) | Email, `SEASON`, `LP_ID`, `LP_DOI_NONCE`, `LP_PREF_TOKEN` (plaintext token), `LP_CONSENT`, list membership, blocklist, Brevo's own delivery and engagement data |
| Consent wording | Unticked checkbox, version `2026-12-09.1`: "Yes, email me the Look Palette newsletter with colour and style notes for my season. I can unsubscribe at any time." (British spelling "colour" in a US-facing form: copy point) |
| Preferences token | 32 random bytes; only the hash in Convex; in the URL fragment; no expiry; masked address on the page |
| Unsubscribe | Preferences page, Brevo `{{ unsubscribe }}` link, list unsubscribe; pushed to Brevo as blocklist + `LP_CONSENT=withdrawn`, retried until accepted |
| Hard bounce / spam complaint | Permanent `suppressed`; signups ignored |
| Re-subscription | New double opt-in with a new nonce |
| Retention and purge | **Only rate-limit rows are purged.** Subscribers and events are kept indefinitely; there is **no deletion function** for a subscriber, and `subscriberEvents` is append-only by design |
| Brevo sync | Outbound: DOI request, attribute updates, unsubscribe only. Inbound: webhook as a hint, then re-read via the API |
| Webhook | Bearer token; body untrusted; 50 events max |
| Email tracking | Brevo open and click tracking: per-link opt-out **not found**; launch gate 3 open (`docs/NEWSLETTER.md` §8) |
| Reconciliation | Scheduled sweep (staging Cron Trigger only); production has none |
| Waitlist separation | Waitlist never read or written by newsletter code (tested) |

All §11 launch gates in `docs/NEWSLETTER.md` remain open; this review
changed none of them. Privacy-relevant gaps before launch: subscriber
retention and deletion (an erasure request conflicts with keeping a
suppression record; the usual answer is a minimal hashed suppression entry
**[LEGAL]**), Brevo data location and DPA, tracking disclosure, and a
postal address for every campaign (Spam Act / CAN-SPAM; see
`REGULATORY-RESEARCH.md`).

## 9. Retention and deletion (brief §4.8)

**No retention period is implemented for any personal data Look Palette
holds in production.** Proposals below are for the owner's decision and
are not current practice.

| Data | Current | Gap | Proposed policy (for decision) |
|---|---|---|---|
| Waitlist | Indefinite | No period, no deletion tool, no unsubscribe | **Approved (O3), not yet operating:** at most 24 months from sign-up, or 90 days after the shopping launch announcement, whichever comes first, subject to legitimate legal and consent-record requirements. Procedure: `RETENTION-AND-DELETION-PROCEDURE.md` |
| Contact messages | Indefinite | No period, no tool. Current contents: 25 spam, 1 owner test | **Approved (O3), not yet operating:** identified spam within 30 days; test submissions when testing is complete; genuine enquiries 12 months after resolution |
| Email in `hey@` | Manual deletion (owner-confirmed) | No period | **Approved (O3), not yet operating:** follow the contact-message period |
| Saved assessment progress | Until the visitor deletes it | None: visitor-controlled | Keep as is; consider an expiry (e.g. 90 days) as a future enhancement |
| UTM session storage | Until the tab/session ends | None | Keep as is |
| Cloudflare Workers Logs | 7 days (Cloudflare documentation) | None | State "a short period (currently about 7 days)" or keep it general |
| Historical GA4/Clarity/Meta data | GA4 2 months (event-level; owner-confirmed); Clarity and Meta not verified | Aggregated GA4 reports and Clarity heatmaps outlive the event-level setting | See §12.5 |
| Newsletter (future) | Indefinite | No deletion path | Delete pending sign-ups not confirmed within 30 days; delete unsubscribed records after 12–24 months except a minimal suppression entry; keep consent evidence for as long as the subscription plus a limitation-period-based window **[LEGAL]** |
| Convex backups | **None configured** (owner-confirmed) | — | Policy may say we do not keep separate backups, without promising it permanently |

Any deletion tooling (an internal Convex mutation, a documented procedure)
is a separate, approved change. Nothing was implemented here.

## 10. Security and operational practices (brief §4.9)

| Practice | Evidence | Safe for a public document? |
|---|---|---|
| HTTPS everywhere, HSTS (2 years), Always Use HTTPS on the zone | Probe headers; release notes 2026-12-06 | Yes: "We use encryption in transit (HTTPS)" |
| Environment isolation: previews cannot use the production database | `src/lib/convex-server.ts`, tests | General statement only ("we separate test and live systems") |
| Secrets only in platform secret stores; build guard refuses `.env.local`; client bundle scanned for keys | `docs/CLOUDFLARE.md`, `scripts/` | General statement only |
| Minimal logging; no request bodies; request logs off | `cloudflare.config.ts` | "We keep technical logs to a minimum" (avoid internal detail) |
| Rate limiting of forms | In-memory only for waitlist/contact | "We use measures to limit abuse" (do not overstate) |
| Access control to data | **Owner-confirmed:** MFA on Cloudflare, Convex, Google Workspace, GitHub, Vercel and Brevo administrative accounts | Only in general terms ("access is limited and protected"); do not list accounts or MFA configuration |
| Encryption at rest | Provider claims, not verified here | Avoid unless quoting the provider |
| Public Convex mutations callable without the app | `docs/BACKEND-SECURITY.md` (proposal not implemented) | Do not mention; it is an open defect |

Words to avoid in public text: "completely secure", "fully anonymous",
"never collected", "encrypted at all times", "we never share".

## 11. Findings and risks

Severity is for prioritisation, not a legal conclusion.

| # | Finding | Severity | When | Proposed treatment (separate approval) |
|---|---|---|---|---|
| F1 | The published Privacy Policy describes analytics, advertising cookies, Google AdWords, orders, credit-card data and "WORLDWIDE" transfers that do not match the site, and clause 10(d) wrongly says analytics may record the assessment page | High (accuracy) | **Immediate** | Replace with the draft once the open decisions in `OWNER-DECISIONS.md` §5 are made |
| F2 | The Terms describe a retail store (purchase, registration, warranty, delivery, PayPal), contain unfilled placeholders ("President of the 30"), leftover "SEASON PALETTE" text, and an indemnity and liability cap written for paid purchases | High (accuracy; possible unfair-contract-term exposure) | **Immediate** | Replace with the draft |
| F3 | No privacy notice or policy link at the waitlist and contact forms | Medium | Immediate, with F1 | Add one sentence and a link at each form (copy change) |
| F4 | No retention period or deletion procedure for waitlist, contact messages or `hey@` email | Medium | Before publishing the policy | **Policy approved (O3, O4); procedure documented, not yet operating** (`RETENTION-AND-DELETION-PROCEDURE.md`; blocker B-4) |
| F5 | `look-palette.vercel.app` is publicly reachable, and its forms are configured for production Convex (Vercel Production has `CONVEX_PROD_URL`; verified) | Medium | Before publishing (the policy must either name Vercel or it must be retired) | Owner decision: retire after 2026-12-20 or disclose |
| F6 | Waitlist API reveals whether an address already signed up | Low–medium | Before commercial launch | Already proposed in `docs/BACKEND-SECURITY.md` §3 |
| F7 | Public Convex mutations can be called directly, bypassing rate limits | Medium (abuse, junk data) | Before commercial launch | `docs/BACKEND-SECURITY.md` proposal |
| F8 | Historical GA4/Clarity/Meta data from before 2026-12-03: GA4 event-level retention 2 months (owner-confirmed); Clarity and Meta retention unverified; projects retained | Low–medium | Before publishing (policy wording) | Disclose past use; proportionate approach in §12.5 |
| F9 | ~~Convex production region and backups unknown~~ **Resolved (owner-confirmed):** US East; no backups configured | — | — | Policy names the United States |
| F10 | Colour picker Reset does not revoke the image's object URL | Low | Deferred | Revoke on reset/new image (small code change) |
| F11 | UTM parameters saved to session storage on page load, before any signup | Low | Deferred | Disclose; optionally read UTMs only at submit |
| F12 | Preview shop disclosure says "at no extra cost to you" and "It never affects which colours we show" | Low (preview only) | Before shopping | See `AFFILIATE-DISCLOSURE-DRAFT.md` |
| F13 | Impact.com verification tag present; relationship undocumented | Low | Before publishing affiliate text | Owner confirms |
| F14 | The policy promises APP compliance although the small business exemption may apply; the promise binds either way | Medium (legal position) | Decide before publishing | **[LEGAL]** / owner (`REGULATORY-RESEARCH.md` A1) |
| F15 | 500 responses return the raw error message to the browser (`getConvexErrorMessage` on non-Convex errors) | Low | Deferred | Generic message (already proposed in `docs/BACKEND-SECURITY.md` §3) |
| F16 | Newsletter has no subscriber deletion or retention | Medium | Before newsletter launch | Design with legal input |
| F17 | Cloudflare Web Analytics (RUM) has a site for lookpalette.com with **automatic installation** (created 2026-12-06). Injection is currently suppressed (no beacon observed), consistent with the documented "Disable RUM" Configuration Rule, but suppression depends on that one rule; the runbook's "Web Analytics: no site" is out of date | Medium (a rule change would silently start RUM, including on the assessment) | Before publishing | §12.2; proposal in `CLOUDFLARE-PRIVACY-HARDENING-PROPOSAL.md` |
| F18 | Cloudflare **Network Error Logging** headers (`report-to`/`nel`, failures only) on every response; browsers send failure reports to `a.nel.cloudflare.com`. Not visible in page network activity | Low | Disclose; decide keep or disable | §12.3 |
| F19 | Worker log query strings are **not redacted** (`redactQueryString` unset, default false). Application logs fire only on errors, mostly on POST API routes without query strings | Low | With the hardening task | `CLOUDFLARE-PRIVACY-HARDENING-PROPOSAL.md` |
| F20 | Bot Fight Mode and zone security settings could not be read through the API (permission error); conditional security cookies (`__cf_bm`, `cf_clearance`) are possible during challenges | Low | Policy wording | Conditional cookie wording in the policy; owner rechecks Bot Fight Mode in the dashboard |
| F21 | No production **Content-Security-Policy** header | Low–medium (security hardening, not a privacy-policy issue) | Separate security review | Not introduced in T14.5; candidate for T14.6 or later (`T14.6-PROPOSED-SCOPE.md`, out of scope list) |

No finding required an emergency change, and none was made.


## 12. Revision 3 (2026-12-11): owner-confirmed settings and Cloudflare reconciliation

### 12.1 Evidence classes used in this section

| Class | Meaning |
|---|---|
| **Owner-confirmed** | Reported by the owner from the provider dashboards (questionnaire, 2026-12-11). Not independently checked by this audit |
| **Agent-verified (separate)** | Checked by a separate coding agent through the Cloudflare API/dashboard on 2026-12-11 and reported by the owner |
| **Verified here** | Observed by this audit on 2026-12-11 in production responses, a browser, the code or official documentation |
| **Unverified** | Could not be established |

Owner-confirmed settings: Convex production region **US East**; Convex
**no backups configured**; GA4 data retention **2 months**; Clarity project
and Meta dataset **retained**; `hey@lookpalette.com` **receives mail and is
monitored**; Google Workspace mail **deleted manually** (no automatic
retention); **no waitlist or contact records exported**; **MFA** on the
Cloudflare, Convex, Google Workspace, GitHub, Vercel and Brevo admin
accounts; contact messages reviewed **manually in Convex**, replies from
Google Workspace; 26 contact records = **25 spam + 1 owner test**.

Corrected by the separate Cloudflare check: the questionnaire said Worker
invocation logging is enabled. It is **disabled** (below). The
questionnaire said Cloudflare security cookies are disabled; the separate
check could not read Bot Fight Mode, so this is treated as **unverified**.

### 12.2 Cloudflare Web Analytics (RUM) versus the suspended marketing analytics

Three different things carry the word "analytics":

| | What it is | Status in production |
|---|---|---|
| **GA4, Microsoft Clarity, Meta Pixel** | Marketing analytics and advertising scripts loaded by the app's consent manager | **Suspended.** `analyticsSuspended = true`, so `getConsentMode()` is `off` in production and the consent manager is not rendered at all. Its code is in the Worker bundle, which does not make it active. Verified here (code; production HTML and browser: no scripts, globals or requests) |
| **Cloudflare Web Analytics / RUM** | A browser beacon (`static.cloudflareinsights.com/beacon.min.js`) that Cloudflare's edge can inject into HTML; it reports page-load timings to `/cdn-cgi/rum` (same origin) | **Site configured but not operating.** Agent-verified (separate): a Web Analytics site exists for lookpalette.com with automatic installation, created 2026-12-06. Verified here: no beacon in the HTML of 7 pages (including the quiz, the `?from=assessment` hand-off and a 404) fetched with browser `Accept: text/html` headers, and in a Chromium session across 8 page loads (281 requests): **no** `/cdn-cgi/` request, **no** `cloudflareinsights` script or `data-cf-beacon` attribute, **no** `__cfBeacon` global, **no** `navigator.sendBeacon` call (instrumented), **no** POST of any kind, including on page hide |
| **Cloudflare infrastructure metrics** | Edge-side request counts, status codes, bandwidth, security events, derived from traffic at Cloudflare | Always on for a proxied zone; no browser script. Keep |

**Why RUM is not operating.** `docs/CLOUDFLARE-DNS-RUNBOOK.md` records a
zone **Configuration Rule** on all incoming requests with **Disable RUM**
and **Disable Zaraz**, created by the owner on 2026-12-06 after the beacon
was found being injected on the `cf-check` test hostname. Cloudflare
documents that a configuration rule's `disable_rum` overrides Web
Analytics for matching requests. The rule could **not** be read through
the API in this audit (the available token has only account/zone read
scopes; ruleset reads returned "Authentication error"), so its presence is
**documented and consistent with observed behaviour**, not directly
verified. There is **no CSP** header on production responses, so a CSP is
**not** what blocks the beacon. Assessment pages are not affected today.

The smoke test (`scripts/smoke.mjs`) fails a deployment if
`cloudflareinsights.com` or `/cdn-cgi/` appears in page HTML, which would
catch the injection returning on the pages it checks.

Discrepancy: the runbook says "Web Analytics: no site … no automatic
setup". The separate check found a site with automatic installation
created on 2026-12-06 (the cutover day). The likely explanation is that
the site was created during or after the cutover; either way, the runbook
is out of date.

### 12.3 Network Error Logging (newly found)

Every production response carries Cloudflare's `report-to` (`cf-nel`
group, endpoint `a.nel.cloudflare.com`) and `nel` headers with
`success_fraction: 0.0` and `max_age` 604800 (7 days). Browsers that
support NEL store this policy for 7 days and send a report to Cloudflare
only when a request to lookpalette.com **fails** at the network level.
These reports are sent by the browser's reporting system, outside the
page, and do not appear in page network logs (so the earlier probe could
not see them). Cloudflare documents that it does not store client IPs in
the NEL pipeline, derives ASN, country and metro area, and does not share
reports with third parties. It can be turned off per zone. Verified here
(headers); Cloudflare's handling is Cloudflare's statement.

### 12.4 Worker logs: configuration, content and retention

Agent-verified (separate), both production and staging: Workers Logs
observability **on**; persistent application logs **on**; sampling
**100%**; automatic invocation logging **off**; tracing **off**; Logpush
**off**; no tail consumers; no external log exports. This matches
`cloudflare.config.ts` (`observability: { enabled: true, logs: {
invocationLogs: false } }`). `redactQueryString` is **not set** (default
`false`). Retention: Cloudflare documents **7 days** for Workers Logs on
the Free and Paid plans.

Application-emitted logs in production (verified here, code):

| Source | When | Content | Personal information? |
|---|---|---|---|
| `logConvexError` (`src/lib/convex-server.ts`) | A waitlist or contact submission fails with a non-validation error (network, Convex outage) | Fixed label; error name, message and cause; Convex host; environment | Not by design. The message comes from the Convex client or network stack, not from form fields; not passed through a redaction function |
| `isConvexConfigured` warning | Convex URL missing | Environment and a fixed reason | No |
| vinext `logRequestError` | An unhandled exception in a route handler or page render | The error object (message and stack) | Not expected; the API routes catch their errors. A framework error message could include a path |
| Newsletter routes, `worker/index.ts` scheduled handler | Newsletter disabled in production (routes 404 first); no Cron Trigger in production | `redactForLog`-sanitised messages; HTTP status | No |

Cloudflare attaches invocation metadata to log events. Whether that
metadata includes the **request URL** when invocation logs are off is
**unverified**. If it does, a query string (for example UTM tags or
`?from=assessment`) could appear alongside an error log; the form API
routes are POSTs without query strings. Request bodies are never logged.

### 12.5 Historical marketing analytics: proportionate approach (recommendation)

- **GA4:** event-level retention 2 months (owner-confirmed). Google states
  that the retention setting affects explorations and funnel reports, not
  standard aggregated reports. Aggregated historical reports therefore
  remain until the property or its data is deleted.
- **Clarity:** project retained. Microsoft documents recordings kept 30 days
  from recording, and heatmaps and favourited recordings 9 months. Data
  from the 2026-12-02/03 window will have aged out of recordings by about
  2027-01-02, and out of heatmaps by about September 2027, unless favourited.
  The project's actual settings are unverified.
- **Meta:** dataset retained; retention unverified.

Recommendation, without deleting anything:
1. Keep all accounts and configurations for possible future commercial use.
2. Leave the data to age out under each vendor's retention; do not open
   individual recordings.
3. Owner checks, read-only, that no Clarity recordings from 2026-12-02/03
   are favourited (favourites extend retention to 9 months), and records
   the Meta dataset's retention when convenient.
4. Disclose past use in one sentence in the Privacy Policy (draft §5.1).
5. Before any restoration, apply `docs/PRIVACY-REVIEW.md` §5–§6 and the
   launch checklist; a fresh GA4 property is an option if a clean start is
   preferred.

### 12.6 Remaining uncertainties (proportionate)

| # | Item | Why it matters | How to close |
|---|---|---|---|
| U1 | Presence of the "Disable RUM" Configuration Rule (documented, behaviour-consistent, not read) | F17 | Owner screenshot or a token with ruleset read |
| U2 | Bot Fight Mode / challenge settings | Conditional cookies | Owner checks dashboard |
| U3 | Whether log events include the request URL when invocation logs are off | Query strings in logs | Inspect one staging error log in Workers Logs |
| U4 | Clarity favourites; Meta dataset retention | Historical data | Owner, read-only |
| U5 | Convex region and backups were owner-confirmed, not seen | PP-7 | Acceptable for publication |

## 13. Revision 4 (2026-12-11): approved decisions and corrected wording

No new technical audit was performed for revision 4. Changes:

- **Owner decisions O1–O15 approved** (`OWNER-DECISIONS.md` §1). Effects on
  findings: F4 (retention) has an approved policy, with the procedure not
  yet operating; F5 (Vercel) is covered by O6 (retire after the 20
  December review); F8 by O7 (retain configurations, investigate, no
  deletion); F17 and F19 by O13/T14.6; F18 by O14 (disable NEL, not yet
  done); F6, F7 and F15 are proposed backend items in T14.6.
- **Precise wording adopted throughout the package:**
  - Cloudflare Web Analytics is **configured** (site with automatic
    installation) but **not observed running**. It is not described as
    disabled at the configuration level.
  - The Disable RUM Configuration Rule is **documented, awaiting direct
    verification** (V1).
  - Application error logs: Convex error messages are **not yet
    sanitised**; the package does not claim the logs cannot contain
    personal information until T14.6 (C2) and V3 are complete.
  - NEL is **currently enabled**; disabling is approved but not done.
- **CSP:** the absence of a production Content-Security-Policy header is
  recorded as a separate security review item (F21, V6). It does not
  explain why RUM is not running, and no CSP is introduced in T14.5.
- **Contact records:** the O15 deletion of the 26 existing records is
  approved and documented (`RETENTION-AND-DELETION-PROCEDURE.md` §9), to be
  performed separately. No record was deleted in this task.
