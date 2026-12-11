# Cookie and browser-storage inventory

Prepared 2026-12-11 against `main` at `82205e1`; production ran `fabbe52` at
the first probe and `82205e1` from 00:46 UTC the same day (re-probed:
identical results).
Code search covered every `localStorage`, `sessionStorage`,
`document.cookie`, `indexedDB` and Cache API use in `src/`. Production was
probed in Chromium (desktop and mobile, 11 pages, no forms submitted).

## 1. Production today (lookpalette.com)

**Cookies for ordinary visits: none observed.** No `Set-Cookie` header on
any probed page (re-checked 2026-12-11 on `82205e1`), and the
browser cookie jar was empty after the probe on desktop and mobile.

| Name | Type | Purpose | Data stored | Party | Expiry | Category | Before any action? | Present in production | How to clear |
|---|---|---|---|---|---|---|---|---|---|
| `look-palette:assessment` | Local storage | Saved self-assessment progress | `{version, mode, answers, path, index}`: the answers given so far | First party | None set; stays until deleted | Strictly necessary for a feature the visitor turns on (opt-in) | **No**: written only after ticking "Save progress on this device" | Yes, when opted in | Untick the box, "Delete saved answers", "Start over" while saving, or clear site data |
| `look-palette-utms` | Session storage | Remember campaign labels from the page address for a later waitlist signup | Up to four UTM values (`utm_source`, `utm_medium`, `utm_campaign`, `utm_content`) | First party | Ends with the browsing session (tab) | Functional / campaign attribution | **Yes**, written on page load when the address has UTM parameters and the page has a signup form | Yes (observed with a UTM-tagged URL) | Close the tab, or clear site data |
| Object URL of a chosen image | In-memory (not storage) | Show the image in the colour picker | The image file | First party | Until the tab is closed or reloaded | Strictly necessary | No: only after choosing an image | Yes | Close or reload the tab |

Nothing else: no consent record (the consent manager is not rendered in
production), no analytics or advertising identifiers, no service worker, no
IndexedDB, no Cache API.

**Conditional Cloudflare security cookies.** Cloudflare may set its own
cookies when a visitor is checked or challenged by its security features.
None was observed for ordinary visits. The owner reported security cookies
as disabled, but a separate check could not read Bot Fight Mode (API
permission error), so the setting is **unverified**. The policy therefore
must not say "no cookies ever".

| Name | Set by | When | Purpose | Expiry (Cloudflare docs) | Category |
|---|---|---|---|---|---|
| `__cf_bm` | Cloudflare | Only if Bot Fight Mode / Bot Management is on | Bot score smoothing; encrypted | 30 minutes of inactivity | Strictly necessary (security) |
| `cf_clearance` | Cloudflare | Only after a visitor passes a challenge | Proof the challenge was passed | 30 minutes by default (configurable) | Strictly necessary (security) |

**Network Error Logging policy (browser-held, not a cookie).** Every
response carries Cloudflare's `report-to` and `nel` headers. Supporting
browsers keep this policy for 7 days (`max_age` 604800) and, only when a
request to lookpalette.com fails at the network level, send a failure
report to Cloudflare (`a.nel.cloudflare.com`). Successful requests are not
reported (`success_fraction: 0.0`). Cloudflare documents that it does not
store client IPs in this pipeline. Cleared with the browser's site data.

**Cloudflare Web Analytics (RUM).** A Web Analytics site with automatic
installation exists for the zone, but no beacon is injected and nothing is
sent from browsers (see `TECHNICAL-PRIVACY-AUDIT.md` §12.2). RUM uses no
cookies or local storage.

## 2. Staging and previews only

| Name | Type | Purpose | Data | Expiry | Notes |
|---|---|---|---|---|---|
| `lookpalette.consent` | Local storage (in-memory fallback if storage is blocked) | The visitor's privacy choice | `{version: 1, analytics, advertising, updatedAt}` | Treated as expired after 365 days or if the version changes | Written only when the visitor chooses. In previews the banner is **inert**: no vendor loads whatever is chosen |
| Newsletter, shop | — | — | — | — | No browser storage. The preferences token lives in the URL fragment and the page's memory only |

## 3. Dormant: what returns if analytics are restored

`analyticsSuspended = true` keeps all of this off in production. Restoring
it needs its own approval (`docs/PRIVACY-REVIEW.md` §6), and the privacy
policy must be updated **before** that release.

| Category (consent) | Vendor | First-party cookies the code knows about | Third-party cookies | Notes |
|---|---|---|---|---|
| Analytics | Google Analytics 4 | `_ga`, `_ga_<id>`, `_gid`, `_gat*` | Google domains | Ads storage denied; Google signals and ad personalisation off in code |
| Analytics | Microsoft Clarity | `_clck`, `_clsk` | `clarity.ms` (for example `MUID`, not enumerated in code) | Session replay of clicks, scrolling and page content |
| Advertising | Meta Pixel | `_fbp`, `_fbc` | `facebook.com` | `autoConfig` off |
| Necessary | Look Palette | — | — | `lookpalette.consent` (above) |

Behaviour when live (code, previously verified with mock vendors): nothing
loads before a choice; "Reject all" and "Accept all" are equal; categories
can be changed from "Privacy choices" in the footer; withdrawing a category
asks the vendor to stop, deletes the first-party cookies listed above and
reloads the page. Cookies on the vendors' own domains cannot be removed by
the site. The self-assessment, and the page opened straight from it, never
load these vendors. No Global Privacy Control or Do Not Track handling
exists in code.

## 4. What the current Privacy Policy says, compared

The published clause 10(b) says cookies "may be used to serve relevant ads
… such as Google Adwords" and that visitors can reject cookies in browser
settings. Today no cookie is set at all, Google Ads is not used, and local
storage (the only persistent storage) is not mentioned anywhere in the
policy except clause 10(d). See `EXISTING-LEGAL-ISSUES.md`.
