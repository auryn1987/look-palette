# Legal claim traceability

Every material factual claim in the drafts, with its evidence. Prepared
2026-12-11 against `main` `82205e1` (production `fabbe52`, then `82205e1`
from 00:46 UTC; privacy behaviour identical).

**Status values:** **Verified** (code and/or production probe this
session) · **Documented** (recorded in a repository document or earlier
check, not re-checked) · **Unverified** (needs the owner, a dashboard or a
provider) · **Decision** (depends on an owner choice, not a fact) ·
**Owner-confirmed** (reported by the owner from a provider dashboard on
2026-12-11; not independently checked) · **Agent-verified (separate)**
(checked by a separate coding agent through Cloudflare on 2026-12-11,
reported by the owner).

A claim is never marked Verified because the old legal text or a design
document says it. **Re-verify every row against the release in production
at the time of publication**; any change to the files listed invalidates
the row.

## Privacy Policy draft (PP)

| # | Claim | Evidence | Status |
|---|---|---|---|
| PP-2a | The guides, assessment and colour picker work without an account or email | No account system (`src/app/signin`, `signup`, `dashboard` are static notices); tools have no sign-in gate | Verified (code) |
| PP-2 / 5a | No cookies for analytics, advertising or tracking; ordinary visits receive no cookies | Production probes 2026-12-11 (`fabbe52` and `82205e1`): empty cookie jar, no `Set-Cookie` | Verified (production) |
| PP-5c | Cloudflare may set short-lived security cookies (`__cf_bm`, `cf_clearance`) during bot checks or challenges, typically 30 minutes | Cloudflare cookie documentation; Bot Fight Mode **not readable** (API permission error); owner reported security cookies disabled | Conditional wording: Verified (docs); setting **Unverified** |
| PP-5d | Cloudflare Web Analytics is turned off for the site: no script runs and nothing is sent from the browser | Agent-verified (separate): RUM site exists with auto-install (2026-12-06). Verified here: no beacon in HTML (7 pages, browser headers), no `/cdn-cgi/`, `sendBeacon`, POST or `cloudflareinsights` in a browser session (8 loads). Documented: "Disable RUM" Configuration Rule (runbook); not readable via API | Behaviour **Verified (production)**; mechanism **Documented**; re-check at publication |
| PP-5.1 | Google Analytics, Clarity and Meta Pixel used until 2026-12-03; stopped then; GA4 detailed event data kept 2 months; accounts kept | `docs/PRIVACY-REVIEW.md` §3 (suspension 2026-12-03); GA4 setting owner-confirmed; Clarity project and Meta dataset retained (owner-confirmed) | Dates Documented; GA4 setting **Owner-confirmed**; Clarity/Meta retention **Unverified** (not stated in the draft) |
| PP-2c / 4.1 | Assessment answers are scored in the browser and not sent to Look Palette or anyone | `src/lib/assessment/score.ts` (pure); no network call in `src/components/season-quiz/*`; only `fetch` calls in `src/` are forms | Verified (code) |
| PP-2d / 4.2 | Colour picker images are processed on the device and not uploaded | `image-color-picker.tsx`: `createObjectURL` → canvas; no network call | Verified (code) |
| PP-2e | We do not sell personal information | No code path discloses data; no data-sharing agreement known | Verified (code) for the website; **Unverified** for offline practices **[OWNER]** confirms |
| PP-2f / 5 | No analytics or advertising tracking currently used | `analyticsSuspended = true`; consent manager not rendered (`getConsentMode` → `off`); probe: no tracker hosts or globals | Verified (code + production) |
| PP-3.1a | Waitlist stores email, form source, optional UTM labels, date/time | `convex/schema.ts` `waitlist`; Convex `_creationTime`; `early-access-form.tsx` sends UTMs | Verified (code) |
| PP-3.1b | Used only for the shopping launch notice and to see which forms people use | No code reads the table; newsletter code never touches it (test) | Verified (code); future use is a **Decision** |
| PP-3.1c | Joining does not subscribe to a newsletter | `docs/NEWSLETTER.md` §3; `tests` assert separation | Verified (code) / Documented |
| PP-3.2 | Contact form stores first name, last name, email, message, date/time | `convex/contact.ts`, schema | Verified (code) |
| PP-3.2b | Emails to hey@ and replies are stored in Google Workspace; the mailbox is monitored | MX `smtp.google.com` (documented); monitoring and manual deletion owner-confirmed | Documented / **Owner-confirmed** |
| PP-3.2c | Contact messages are read manually; replies sent by email where needed; spam deleted | Owner-confirmed handling (Convex dashboard, Google Workspace); spam deletion is a proposal | Handling **Owner-confirmed**; spam deletion **Decision** |
| PP-3.3a | Hosting provider receives IP, browser, URL, referrer | Inherent in HTTP via Cloudflare | Verified (architecture) |
| PP-3.3b | Website code uses the IP only briefly for rate limiting and does not store it | `src/lib/client-ip.ts`; in-memory `Map` in both routes; nothing written to Convex or logs | Verified (code) |
| PP-3.3c | We do not log every page request; short technical error logs kept about 7 days, not designed to contain personal information | `cloudflare.config.ts` (`invocationLogs: false`); agent-verified (separate): invocation logs off, Logpush off, no tail consumers; Cloudflare docs: 7-day retention; code review of log calls (`TECHNICAL-PRIVACY-AUDIT.md` §12.4). Whether log events carry the request URL is unverified | **Verified** (config, code, docs) |
| PP-3.3d | Cloudflare network error logging reports failed connections only | Production `nel` header `success_fraction: 0.0`, `report-to` `a.nel.cloudflare.com`; Cloudflare NEL documentation | Verified (production headers); Cloudflare handling per Cloudflare |
| PP-3.4 | No accounts, payments, postal addresses, orders; no purchased lists | Code search | Verified (code); lists **[OWNER]** |
| PP-4.1a | Analytics never run on the self-assessment | `analytics-routes.ts`, `TrackerFreeGuard`, consent manager skip; and currently nothing runs at all | Verified (code + production) |
| PP-4.1b | Result link includes the season and `from=assessment`, not answers | `result-step.tsx` `paletteGuidePath(slug, { fromAssessment: true })` | Verified (code) |
| PP-4.1c | Saving is optional, off by default, local storage only, removable three ways | `saved-progress.ts`, `season-quiz.tsx` (`useState(false)`, `toggleSaving`, `deleteSaved`) | Verified (code) |
| PP-4.2a | Photo metadata is not read | No EXIF parsing in the component or dependencies used by it | Verified (code) |
| PP-4.2b | Reset clears the image and colours; memory released on close/reload | `reset()` clears state and canvas; object URL not revoked (F10) | Verified (code) |
| PP-4.3 | Share/copy shares the plain guide URL; PNGs made on the device | `palette-actions.tsx` `shareUrl()`, `canvas.toBlob` | Verified (code) |
| PP-5a | Storage table: `look-palette:assessment` (local), `look-palette-utms` (session) | Code search; probe observed the session key with a UTM URL | Verified (code + production) |
| PP-5b | No third party collects activity across sites over time | Probe: no third-party requests | Verified (production), re-check at publication |
| PP-6 | Purposes and "no advertising use" | As above | Verified (code) |
| PP-7a | Cloudflare hosts the site | DNS → Cloudflare IPs; `server: cloudflare`; `docs/CLOUDFLARE.md` | Verified (production) |
| PP-7b | Convex stores waitlist and contact data | `src/lib/convex-server.ts`, functions | Verified (code) |
| PP-7c | Sign-ups and contact messages are stored in the United States (Convex) | Owner-confirmed: Convex production region US East; consistent with the production URL having no region label | **Owner-confirmed** |
| PP-7d | Vercel backup hosting receives requests to the backup address | `look-palette.vercel.app` 200, `Server: Vercel`; Vercel Production env has `CONVEX_PROD_URL` (`vercel env ls`, 2026-12-11) | Verified (reachability and configuration) |
| PP-8 | Retention periods | Owner proposals (24 months / 90 days after launch; spam 30 days; enquiries 12 months after resolution); manual procedure proposed | **Decision** (pending approval; not current practice) |
| PP-8b | We delete manually; deleted information may remain briefly in providers' systems | Owner-confirmed: no Convex backups configured; Google Workspace manual deletion | **Owner-confirmed**; wording avoids guarantees |
| PP-9 | Requests handled free, within 30 days | No procedure exists | **Decision** |
| PP-9b | Launch emails will include unsubscribe | No email system for the waitlist exists yet | **Decision** (commitment; must be implemented) |
| PP-11 | Not directed to children under 13 | Content is general audience | **Decision** |
| PP-12a | HTTPS for the whole site | HSTS header on production; Always Use HTTPS | Verified (production) / Documented |
| PP-12b | Test systems separate from live | `src/lib/convex-server.ts` refusal of prod URL outside production; separate Workers | Verified (code) |
| PP-12 | Access to accounts limited and protected | Owner-confirmed: MFA on all six admin accounts (not named in the public text) | **Owner-confirmed** |
| PP-13 | Social links open other sites; no embeds or tracking | `site-data.ts` `socialLinks`, footer `<a target=_blank rel=noreferrer>`; probe: no third-party requests | Verified (code + production) |

## Terms of Use draft (TOU)

| # | Claim | Evidence | Status |
|---|---|---|---|
| PP-1 / TOU-1 | Operated by an individual sole trader in Victoria with the registered business name VIA VENTURES, ABN 38 181 104 715; not a company | Owner confirmation (A1); ABN Lookup 2026-12-11: ABN active since 2017-09-01, Individual/Sole Trader, business name VIA VENTURES from 2024-12-13, main business location VIC | **Verified (official public record)** |
| PP-15 / TOU-14 | "Look Palette, a website of VIA VENTURES" | Owner confirmation; Look Palette not itself a registered business name (ABN Lookup) | Verified; business-name question open (O1, L5) |
| TOU-2a | Free; no account; no charge | Code (no payments, no accounts) | Verified (code) |
| TOU-2b | We do not sell products on this website | No commerce code; `/shop` 404 in production | Verified (code + production) |
| TOU-2c | Shopping features not available yet | `isShopPreviewEnabled` false in production; probe `/shop` 404 | Verified |
| TOU-3 | Assessment is educational; results affected by lighting and screens; full version and neighbouring seasons available | `ASSESSMENT_DISCLAIMER`; quick and full modes; comparison/alternatives in `result-step.tsx` | Verified (code) |
| TOU-4 | Colours are approximate on screens | Nature of the medium; quiz intro already says so | Verified (existing approved copy) |
| TOU-6 | Palette PNG downloads and hex copying exist | `palette-actions.tsx`, `image-color-picker.tsx` | Verified (code) |
| TOU-8 | Links to social media; future retailer links | `site-data.ts` | Verified (code) |
| TOU-12 | Governing law Victoria | Current Terms | **Decision [OWNER/LEGAL]** |

## Affiliate Disclosure draft (AD)

| # | Claim | Evidence | Status |
|---|---|---|---|
| AD-1a | Some links are affiliate links | None exist | **Not yet true: do not publish** |
| AD-1b | Look Palette does not sell, take payments, ship or handle returns | Code | Verified (code) and intended model |
| AD-1c | No extra cost to the buyer | Program terms not available | **Unverified** |
| AD-1d | Commissions do not affect matching/ranking | No production ranking exists | **Unverified** |
| AD-1e | Named networks (Channel3, Impact) | Enquiry pending; Impact tag only | **Unverified** |

## Discrepancies found between documentation and code

| Topic | Documentation says | Code / production shows | Resolution |
|---|---|---|---|
| Privacy Policy 10(d) | Analytics "may record … the assessment page" | Analytics suspended; the quiz is permanently tracker-free | Policy wrong; the draft fixes it |
| Privacy Policy 10(b) | Cookies for ads via Google AdWords | No cookies; no Google Ads | Policy wrong |
| Privacy Policy 2(b) | Phone, address, orders, credit cards | Email (+names for contact) only | Policy wrong |
| Terms 3–7 | Registration, purchases, PayPal, delivery | None exist | Terms wrong |
| `docs/PRIVACY-REVIEW.md` baseline | Hosting: Vercel | Cloudflare since 2026-12-06 (Vercel = rollback) | That doc predates the cutover; this package supersedes it for hosting facts |
| Preview `AffiliateDisclosure` | "at no extra cost … never affects which colours we show" | No evidence yet | Flagged (F12) |
| Site copy "Upload a photo" (colour picker) | Implies upload | Nothing uploaded | Copy suggestion |
| `docs/BACKEND-SECURITY.md` | Vercel scoping for secrets | Cloudflare now hosts production | Doc partly outdated (not a legal claim) |
| `docs/CLOUDFLARE-DNS-RUNBOOK.md` | "Web Analytics: no site … no automatic setup" | Agent-verified (separate): a Web Analytics site with automatic installation exists, created 2026-12-06; injection not observed (Configuration Rule documented) | Runbook out of date (hardening proposal H6) |
| Owner questionnaire (2026-12-11) | Worker invocation logging enabled | Agent-verified (separate) and repo config: **disabled** | Corrected; the questionnaire answer was wrong |
| Owner questionnaire (2026-12-11) | Cloudflare security cookies disabled | Bot Fight Mode not readable (API permission error); none observed | Treated as unverified; policy uses conditional wording |
| Earlier probes | "0 third-party requests" read as "no Cloudflare reporting" | Network Error Logging reports go from the browser's reporting system, outside page network activity | NEL disclosed (PP-3.3d) |
