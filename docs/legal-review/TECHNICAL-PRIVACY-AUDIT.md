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

How the owner reads and answers messages is **unverified** (presumably the
Convex dashboard, replying from `hey@lookpalette.com`). **[OWNER]**

### 3.3 Email sent directly to hey@lookpalette.com

| Field | Finding |
|---|---|
| Data | Whatever the sender includes, plus email headers |
| Storage | Google Workspace mailbox (MX `smtp.google.com`, documented in release notes) |
| Retention, access, deletion | **Unverified**: Google Workspace settings are not in the repository **[OWNER]** |
| Status | Enabled; the only public contact address (enforced by `tests/public-content.test.ts`) |

### 3.4 IP address and request metadata

| Field | Finding |
|---|---|
| Data | IP address, user agent, requested URL (including query, e.g. `?from=assessment`, UTM parameters), referrer, TLS and timing data |
| Processing | Cloudflare edge and Worker on every request. The app reads the IP only in `/api/contact` and `/api/subscribe`, for rate limiting |
| Storage by Look Palette | **None.** The IP is a key in an in-memory `Map` inside one Worker isolate (5 signups or 3 messages per 15 minutes), never written to Convex or logged. Verified (code: `src/lib/client-ip.ts`, the two routes) |
| Storage by Cloudflare | Cloudflare's own edge, security and analytics processing is outside the app; Worker request logs are **off**. Zone-level settings (security level, Bot Fight Mode, firewall events, zone analytics retention) are **unverified** **[OWNER]** |
| Status | Enabled (inherent in serving a website) |

### 3.5 Server and error logs

| Field | Finding |
|---|---|
| Data | `console.error` from `logConvexError`: a fixed label, error name and message, the Convex host and the environment. No request body, email or IP is passed to it |
| Storage | Cloudflare Workers Logs (observability on, invocation logs off). Retention **unverified** for the Paid plan; `docs/CLOUDFLARE.md` records 7 days on Free |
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

See `COOKIE-AND-STORAGE-INVENTORY.md`. Production sets **no cookies**.

### 3.10 Analytics and advertising identifiers

| Item | Production | Evidence |
|---|---|---|
| GA4 `G-VH7XSDP7VY`, Clarity `yb7mjs8mzh`, Meta Pixel `930663906200948` | **Not loaded since 2026-12-03** (suspended). The ids remain in code and the vendor accounts still exist | `src/components/consent/vendors.ts`; `docs/PRIVACY-REVIEW.md` |
| Historical data at those vendors | Before 2026-12-03 the live site loaded all three (since before v1.0). Data collected then is held by Google, Microsoft and Meta under each account's retention settings, which are **unverified** (`docs/PRIVACY-REVIEW.md` §5) | **[OWNER]** |
| Impact (affiliate network) | A `<meta name="impact-site-verification">` tag is on every page. It is inert (no script, no request) and indicates an Impact.com account or application. Its status is **unverified** | `src/app/layout.tsx` |

### 3.11 Rate-limiting records

- Waitlist and contact: in-memory only, per Worker isolate (above). No
  record persists.
- Newsletter (disabled; dev only): Convex `rateLimits` with HMAC-keyed IP
  (IPv6 /64), deleted hourly two hours after the window
  (`convex/crons.ts`, `convex/newsletter.ts` `purgeExpiredRateLimits`).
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
| Cloudflare | DNS, CDN, TLS, Workers hosting, Workers Logs | **Active** | Every request (IP, headers, URL); form bodies in transit; error logs | Global edge; Cloudflare is US-headquartered. No residency guarantee inferred from the Melbourne edge | Cloudflare Customer DPA applies to self-serve plans (not re-read here) | Zone security/analytics settings; plan's log retention |
| Convex | Database and functions | **Active** | Waitlist and contact records | **Unverified.** Dev is `ap-southeast-2` (Sydney, region in its URL). The production URL has no region label; Convex offers US East, EU (Ireland), Sydney and Canada (docs.convex.dev/production/regions, 2026-12-11). Do not state a country until the dashboard is checked | Convex terms and DPA not reviewed | **Region; backups; who has access** |
| Google Workspace | Email for `hey@lookpalette.com` | **Active** | Emails people send | Unverified | Google Workspace data processing terms (not reviewed) | Retention settings |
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
| Waitlist | Indefinite | No period, no deletion tool, no unsubscribe | Keep until the shopping launch announcement is sent plus a short window (e.g. 90 days) for follow-up questions; then delete, unless the person opts into something new. Delete on request within 30 days. Review annually if launch slips (e.g. delete records older than 24 months with no launch) |
| Contact messages | Indefinite | No period, no tool | 24 months after the last message in the conversation, unless needed for a legal claim |
| Email in `hey@` | Unknown (Google Workspace) | Not documented | Same as contact messages |
| Saved assessment progress | Until the visitor deletes it | None: visitor-controlled | Keep as is; consider an expiry (e.g. 90 days) as a future enhancement |
| UTM session storage | Until the tab/session ends | None | Keep as is |
| Cloudflare Workers Logs | Provider default | Period unverified on Paid | Confirm and state "a short period set by our hosting provider" |
| Historical GA4/Clarity/Meta data | Vendor settings | Unverified | Confirm settings; consider deleting the old properties if analytics will be re-created |
| Newsletter (future) | Indefinite | No deletion path | Delete pending sign-ups not confirmed within 30 days; delete unsubscribed records after 12–24 months except a minimal suppression entry; keep consent evidence for as long as the subscription plus a limitation-period-based window **[LEGAL]** |
| Convex backups | Unknown | Whether backups exist, and their retention | Confirm; disclose that deleted data can persist in backups for a limited period |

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
| Access control to data | Convex/Google/Cloudflare accounts; MFA status **unverified** | Only after the owner confirms MFA: "Access is limited to people who need it" |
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
| F4 | No retention period or deletion procedure for waitlist, contact messages or `hey@` email | Medium | Decide before publishing the policy | Owner decision (§9), then a documented manual procedure; tooling later |
| F5 | `look-palette.vercel.app` is publicly reachable, and its forms are configured for production Convex (Vercel Production has `CONVEX_PROD_URL`; verified) | Medium | Before publishing (the policy must either name Vercel or it must be retired) | Owner decision: retire after 2026-12-20 or disclose |
| F6 | Waitlist API reveals whether an address already signed up | Low–medium | Before commercial launch | Already proposed in `docs/BACKEND-SECURITY.md` §3 |
| F7 | Public Convex mutations can be called directly, bypassing rate limits | Medium (abuse, junk data) | Before commercial launch | `docs/BACKEND-SECURITY.md` proposal |
| F8 | Historical GA4/Clarity/Meta data from before 2026-12-03 is held under unverified retention | Low–medium | Before publishing (policy wording) | Owner checks settings; decide whether to mention past analytics |
| F9 | Convex production region and backups unknown | Medium (policy accuracy) | Before publishing | Owner checks the dashboard |
| F10 | Colour picker Reset does not revoke the image's object URL | Low | Deferred | Revoke on reset/new image (small code change) |
| F11 | UTM parameters saved to session storage on page load, before any signup | Low | Deferred | Disclose; optionally read UTMs only at submit |
| F12 | Preview shop disclosure says "at no extra cost to you" and "It never affects which colours we show" | Low (preview only) | Before shopping | See `AFFILIATE-DISCLOSURE-DRAFT.md` |
| F13 | Impact.com verification tag present; relationship undocumented | Low | Before publishing affiliate text | Owner confirms |
| F14 | The policy promises APP compliance although the small business exemption may apply; the promise binds either way | Medium (legal position) | Decide before publishing | **[LEGAL]** / owner (`REGULATORY-RESEARCH.md` A1) |
| F15 | 500 responses return the raw error message to the browser (`getConvexErrorMessage` on non-Convex errors) | Low | Deferred | Generic message (already proposed in `docs/BACKEND-SECURITY.md` §3) |
| F16 | Newsletter has no subscriber deletion or retention | Medium | Before newsletter launch | Design with legal input |

No finding required an emergency change, and none was made.
