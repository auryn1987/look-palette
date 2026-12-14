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
| PP-5d | Cloudflare Web Analytics "is set up in our Cloudflare account, but it is not currently active on our website: the script is not added to our pages and no measurements are sent from your browser" | Configuration: site exists (agent-verified, separate, 2026-12-11); automatic installation disabled (owner-confirmed 2026-12-14). Mechanism: Disable RUM Configuration Rule (owner-confirmed 2026-12-11 and 2026-12-14). Behaviour: verified 2026-12-14 (no beacon in HTML of 9 pages; browser probes on desktop and mobile with no `/cdn-cgi/`, `sendBeacon` or `cloudflareinsights`) | Behaviour **Verified**; configuration and mechanism **Owner-confirmed** (T14.6 C5, C6) |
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
| PP-3.3b | Website code uses the IP only briefly for rate limiting and does not store it | `src/lib/client-ip.ts`; in-memory `Map` in both routes; nothing written to Convex or logs | Verified (code), live wording. **Replaced by PP-3.3 IP (amended) at T14.6 PR B's production release** |
| PP-3.3c | We do not log every page request; technical error logs kept up to about 7 days; "we try to keep personal information out of them, but they can sometimes include technical details" | `cloudflare.config.ts` (`invocationLogs: false`); agent-verified (separate): invocation logs off, Logpush off, no tail consumers; Cloudflare docs: 7-day retention; code review (`TECHNICAL-PRIVACY-AUDIT.md` §12.4): Convex error messages not yet sanitised (T14.6 C2); URL in log metadata unverified (V3). **T14.6 PR A (not yet deployed):** error messages and causes pass through `redactForLog` (C2); `redactQueryString` configured for both Workers (C1); production changes on deploy | **Verified** (config, code, docs); wording deliberately does not claim logs cannot contain personal information; stays accurate after T14.6 |
| PP-3.3d | Cloudflare network error logging: turned off on 14 December 2026; browsers holding the earlier instruction may report failed connections for at most seven days after their last visit before then; successful visits were never reported (T14.6 PR A wording, option B) | Owner-confirmed: NEL disabled 2026-12-14. Observed: no `nel`/`report-to` on 15 production URLs (pages, API, 404, cached static files, both redirects), 2026-12-14. Earlier policy had `success_fraction: 0.0`, `max_age` 604800 s (7 days). Not API-verified (existing token cannot read the setting) | **Verified (production behaviour)** + owner-confirmed setting; publish with PR A |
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
| PP-8 | Retention periods (24 months / 90 days after launch; spam 30 days; tests when complete; enquiries 12 months after resolution; exceptions) | Owner decision O3 (approved 2026-12-11); procedure documented | **Approved policy**; procedure **not yet operating** (blocker B-4) |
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
| Site copy "Upload a photo" (colour picker) | Implies upload | Nothing uploaded | Intro reworded in T14.8 (see below); the button still reads "Upload image" |
| `docs/BACKEND-SECURITY.md` | Vercel scoping for secrets | Cloudflare now hosts production | Doc partly outdated (not a legal claim) |
| `docs/CLOUDFLARE-DNS-RUNBOOK.md` | "Web Analytics: no site … no automatic setup" | Agent-verified (separate): a Web Analytics site with automatic installation exists, created 2026-12-06; injection not observed (Configuration Rule documented) | Runbook out of date (hardening proposal H6) |
| Owner questionnaire (2026-12-11) | Worker invocation logging enabled | Agent-verified (separate) and repo config: **disabled** | Corrected; the questionnaire answer was wrong |
| Owner questionnaire (2026-12-11) | Cloudflare security cookies disabled | Bot Fight Mode not readable (API permission error); none observed | Treated as unverified; policy uses conditional wording |
| Earlier probes | "0 third-party requests" read as "no Cloudflare reporting" | Network Error Logging reports go from the browser's reporting system, outside page network activity | NEL disclosed (PP-3.3d) |

## Revision 4 additions (2026-12-11)

| # | Claim (draft 4 / Terms draft 3) | Evidence | Status |
|---|---|---|---|
| PP-1b | "This mailbox is monitored" | Owner-confirmed (D5) | **Owner-confirmed** |
| PP-3.1b | One announcement only; no newsletter enrolment | Owner decision O9; code (waitlist never read by newsletter code) | **Approved policy**; code Verified |
| PP-3.3d | Network error logging turned off; earlier stored instructions expire within 7 days | Owner-confirmed 2026-12-14; production headers absent 2026-12-14 (T14.6 C7) | **Verified (behaviour)**; done (O14) |
| PP-9 / PP-10 | Aim to respond within 30 days, or sooner where the law requires; requests handled individually; no fee | Owner decisions O4, O5 | **Approved policy**; not yet exercised |
| PP-11 | Not directed to children under 13 | Owner decision O8 | **Approved policy** |
| PP-1 / PP-15 | Operator: VIA VENTURES (registered business name of an individual sole trader), ABN, Victoria; LOOK PALETTE not called registered | ABN Lookup; O1 (registration not yet done); O12 | **Verified** / **Approved policy** |
| TOU-12 | Governing law Victoria; mandatory consumer protections preserved | Owner decision O2 | **Approved policy** |
| PP-7 Vercel row | Vercel backup receives requests to the backup address | Verified 2026-12-11; O6 retirement pending | **Verified**; remove after retirement |

## Revision 6 (implemented text, `content/legal/*.md`)

Rows below supersede earlier rows for the same claims. Re-check every row
against the release at B-6.

| # | Claim in the implemented text | Evidence | Status |
|---|---|---|---|
| PP-1 / TOU-1 / PP-15 / TOU-14 | Operated by an individual sole trader in Victoria (ABN 38 181 104 715) trading under the registered business names LOOK PALETTE and VIA VENTURES | ABN Lookup (VIA VENTURES, sole trader, VIC: verified 2026-12-11); LOOK PALETTE on ABN Lookup from 11 Dec 2026 (checked 2026-12-13) | **Verified** |
| PP-2 | Free tools without name or email; we collect what you provide via the forms; hosting providers process technical information | Code; architecture | Verified |
| PP-3.1 | Main purpose: one announcement; secondary: form source and campaign labels to understand how people join | O9; code (source and UTM fields) | Approved policy; Verified (code) |
| PP-3.3 IP | IP used briefly in memory for form rate limiting; not saved with the record; our code does not write it to the database or error logs; providers process IPs under their own practices | `src/lib/client-ip.ts`, routes, `convex/schema.ts`, `logConvexError` (no IP) | Verified (code); provider handling not claimed. Live wording until T14.6 PR B's production release |
| PP-3.3 IP (amended, T14.6 PR B) | A coded identifier is made from the IP with a secret key; it does not show the IP but can relate to the person (personal information); stored only with a count and a time, separately from the sign-up or message; deleted automatically within about three hours; a coded fingerprint of each contact message kept for the same period to avoid storing it twice; the IP itself is not saved with the record or written to the database or error logs | `clientKey` (`src/lib/client-ip.ts`: HMAC-SHA-256, Worker-only `RATE_LIMIT_KEY_SECRET`); `convex/rateLimits.ts` (`key`, `windowStart`, `count` only); `convex/contact.ts` (SHA-256 fingerprint); hourly purge after 2 hours (`convex/crons.ts`); tests: no IP in any stored row, purge, routes send only the key (`tests/forms.test.ts`, `tests/forms-convex.test.ts`). Described as pseudonymous, not anonymous | **Verified (code, tests)**; applied in PR B; published with the production Worker release (rollout step 4). Production behaviour to verify after release |
| PP-3.3 NEL | "Until 14 December 2026, Cloudflare also asked some browsers to report … We have turned this off … at most seven days after that browser's last visit before we turned it off" | Owner-confirmed NEL disabled 2026-12-14; production headers absent on all 15 URLs checked 2026-12-14; `max_age` of the earlier policy 604800 s | **Verified (production behaviour)**; option B approved by the owner 2026-12-14; published with PR A |
| PP-4.2 | Reset clears the image and selected colors from the tool; no server-side copy | `reset()`; no network call | Verified (code) |
| PP-4.3 | A shared guide link shows which palette; no answers or assessment record in it | `palette-actions.tsx` `shareUrl()` | Verified (code) |
| PP-5 cookies | Cloudflare may set short-lived security cookies; lifetime set by Cloudflare per cookie and configuration | Cloudflare cookie docs; none observed for ordinary visits | Verified (docs, production) |
| PP-5 Web Analytics | Set up in the account but not active; no script, no measurements sent | Owner-confirmed 2026-12-14: automatic installation disabled and the Disable RUM Configuration Rule still enabled. Observed 2026-12-14: no beacon in the HTML of 9 pages requested as `text/html`; desktop and mobile browser probes with no `/cdn-cgi/`, RUM or `sendBeacon` requests. Not API-verified | Verified (behaviour) / Owner-confirmed (configuration) |
| PP-5 DNT/GPC | No third-party analytics/advertising/social tools added; the site does not change behavior for DNT/GPC because there is no such tracking | Code (no GPC/DNT handling; `analyticsSuspended`); probes | Verified |
| PP-5.1 | Past analytics data "may remain" with Google, Microsoft or Meta; GA4 event-level 2 months, not all aggregated reports | GA4 setting owner-confirmed; Google docs | Owner-confirmed / Verified (docs) |
| PP-7 Vercel | Backup address publicly reachable; requests and any form submissions pass through Vercel to Convex | `look-palette.vercel.app` 200; Vercel Production has `CONVEX_PROD_URL` | Verified |
| PP-8 | Approved retention periods; manual review; residual copies may remain under providers' processes | O3; procedure operating (owner-confirmed) | Approved policy; **Operating (owner-confirmed)** |
| Forms | Waitlist notice: "We'll use your email only to tell you once when shopping launches." Contact notice: "We use your name, email and message only to read and reply to your message." Both link to the Privacy Policy | `early-access-form.tsx`, `contact-form.tsx`; e2e `signup.spec.ts` "collection notices" | Verified (code, tests) |

## T14.8 interface wording (2026-12-13)

T14.8 shortened on-site copy after T14.5 was published. This changed the
evidence for the rows below. Each row was re-checked against the T14.8
branch merged with `main` `b516794`. The legal texts (`content/legal/*.md`)
and form collection notices are unchanged. T14.8 changed no network, storage
or form-handling code.

| # | Claim and on-site wording | Evidence | Status |
|---|---|---|---|
| PP-2a | No account or email. Home: "No account or email needed." Tools: "Both tools are free and require no account or email." Quiz intro: "No uploads, account or email needed." | No account system; no sign-in gate | Verified (code) |
| PP-2c / 4.1 | Quiz intro: "Answers stay in your browser." (was "Your answers stay in your browser. Nothing is uploaded…") | `score.ts` pure; no network call in `season-quiz/*` | Verified (code) |
| PP-2d / 4.2 | Picker intro: "Build a reusable palette from a photo. Your image stays on this device." Tools card: "Choose a photo on your device" | `image-color-picker.tsx`: `createObjectURL` → canvas; no network call | Verified (code) |
| PP-4.3 / TOU-6 | Guide: "Download all N displayed colors as a PNG on your device. Shared links open the default 64-color guide." (was "Links go straight to this guide. The image is created on your device.") The guide PNG now contains the selected 16–64 colours. The quiz PNG still contains the 10 best colours and 5 neutrals | `palette-actions.tsx` `shareUrl()` unchanged; `canvas.toBlob`; `palette-image.ts`; e2e `results-sharing.spec.ts` (no requests, PNG pixels, plain guide URL) | Verified (code, tests) |
| TOU-3 | Disclaimer unchanged (`ASSESSMENT_DISCLAIMER`). On a guide opened from the assessment, it is in full inside the "About this result" disclosure. It stays visible on the analysis page and the result | `assessment-origin-banner.tsx`, `result-step.tsx`, `seasonal-color-analysis/page.tsx`; e2e disclosure test | Verified (code, tests) |
| TOU-4 | Quiz intro: "Compare fabrics near your face. Screen colors are approximate." | `season-quiz.tsx` | Verified (code) |
| Forms | Collection notices unchanged. The footer keeps its optional wording ("Not needed for the free assessment"). On `/` and `/tools/seasonal-color-analysis` it links to the in-page form, which has the notice | `footer-signup.tsx`, `early-access-form.tsx`; e2e `signup.spec.ts` | Verified (code, tests) |

