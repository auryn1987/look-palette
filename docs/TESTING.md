# Testing

| Layer | Tool | Location | Command | In CI |
|---|---|---|---|---|
| Lint | ESLint | — | `npm run lint` | Yes |
| Types | TypeScript | — | `npm run typecheck` | Yes |
| Unit / policy | Vitest (node) | `tests/*.test.ts` | `npm test` | Yes |
| Browser | Playwright (Chromium) | `e2e/*.spec.ts` | `npm run build:e2e && npm run test:e2e` | Yes |
| Smoke | `scripts/smoke.mjs` | — | `npm run smoke -- <url>` | Yes (local build) |

All of these run in the single required `ci` job (`.github/workflows/ci.yml`).
The browser tests add roughly 1–1.5 minutes, most of it installing Chromium.

## Unit and policy tests (Vitest)

Added in T0 and T2. They cover environment and Convex isolation
(`environment-isolation`, `api-isolation`), build safety, public-content claims
and the disabled photo-analysis API.

T5 added `tests/saved-progress.test.ts` (strict validation of saved quiz
progress: 27 cases). T4b added `tests/seasons.test.ts` (shared season identity) and
`tests/assessment/` (the scoring engine, using synthetic fixtures in
`fixtures.ts`). `sensitivity.test.ts` prints sensitivity tables when run with
`--silent=false`. See `docs/ASSESSMENT-ENGINE.md`.

## Browser tests (Playwright)

`playwright.config.ts` starts `next start` on port 3100 against the existing
production build. Every Convex variable and `VERCEL`/`VERCEL_ENV` is set to an
empty string. Next.js does not let `.env.local` override variables that are
already set, so the server under test is "development" with **no database
backend**.

Every test uses the auto fixture in `e2e/test.ts`, which:

- aborts any request that leaves the site under test (no analytics, no
  third-party dependencies, no flakiness from external services);
- aborts any browser `POST` to `/api/subscribe` or `/api/contact` and fails the
  test, so no test can create records;
- fails the test on uncaught page errors;
- makes `page.goto`, `reload`, `goBack` and `goForward` wait until React has
  hydrated the new document (see "Hydration readiness" below).

| Spec | Covers |
|---|---|
| `navigation.spec.ts` | Homepage hero and palette links; desktop header links; logo; footer links |
| `palettes.spec.ts` | Palette index and all 12 `/palettes/<slug>` routes (status, `h1`, title, swatches). Colour accuracy: every swatch section (64- and 16-colour palette, best colors, neutrals, colors to avoid, skin) shows exactly the palette data in order, painted with its labelled value at full opacity with no filter |
| `hydration.spec.ts` | The hydration barrier after direct navigation, reload, client-side navigation and full-page link navigation; non-HTML responses pass straight through. Early interaction without the barrier: mobile menu, colour-picker upload, palette "Copy link" |
| `layout.spec.ts` | DESIGN.md rules on all 12 palette guides at 320, 375, 768 and 1440 px: one `h1`, no horizontal overflow, the palette starting on the first screen, swatch grids at 4/6/8 columns, image galleries at 2/3/(3–4) with one tile size on desktop. Touch targets of at least 44 px on 10 pages at 375 and 1440 px (inline text links exempt). Season cards on the home, palette index and seasonal colour analysis pages: all 12 in order, one link each with no nested controls, "View the <season> palette" names, two columns on mobile, Tab order, whole-card click |
| `quiz-layout.spec.ts` | Assessment layout (T14.1 additions: Continue / Back from the end of a long question shows the new heading at 375 and 1440 px, keyboard and reduced motion, no movement when choosing an answer, validation message on screen and unobscured at 320/375/1440 and cleared, "Color comparison N" and context lines): intro header and start buttons on the first screen; compact header once started; answer rows ≥ 56px and full width; the sticky Back / Continue bar on screen, resting below the last answer, and never hiding a keyboard-focused answer; Set A / Set B side by side on a phone; static bar on short landscape screens; no overflow at 320 px; first question and Continue on one desktop screen |
| `guard.spec.ts` | The guard still fails tests on page errors, including WebKit's cancelled-prefetch message when no navigation is under way |
| `signup.spec.ts` | One shopping-updates form per page: the home page has only its in-page form, with no footer link; on the seasonal colour analysis page the footer links to the in-page form (anchor clears the sticky header, Tab enters the form) and that form still submits with its source; other pages keep the footer form |
| `mobile-navigation.spec.ts` | 390×844 viewport: menu button state, open/close, Escape, backdrop, scroll lock, navigation, no horizontal overflow |
| `color-picker.spec.ts` | Compare mode (homepage link carries the season without a URL value, verdict, keyboard, shared image); upload, pointer and keyboard sampling (crosshair, arrow keys, Enter/Space), non-pointer "Add color at crosshair" and "Add main colors", plain-language descriptions, 320 px layout, sampling and de-duplication, format conversion, copy (clipboard), remove, reset, keyboard reachability, axe (WCAG 2.1 AA, serious/critical); upload on the first screen on a phone; a file that isn't an image gets a message |
| `routing.spec.ts` | Trailing-slash 308s, 404 page for unknown routes and seasons, `/api/seasonal-analysis` 404 for GET and POST, no photo upload on the analysis page, `/api/subscribe` 405 and 503 without a backend |
| `accessibility.spec.ts` | axe WCAG 2.2 AA (every impact level) on 21 pages at 1280 px and 390 px; measured 4.5:1 contrast of each guide's heading, subtitle and description over every sampled pixel of its photo; early-access and contact email fields: labels, `autocomplete`, announced results, focus indicator |
| `analytics.spec.ts` | Five pages: no GA/Clarity/Meta scripts, IDs or globals, and zero third-party requests before consent |
| `consent.spec.ts` | Consent banner and preferences with mock vendors: first visit loads nothing and sets no cookie; Accept all, Reject all, analytics only, advertising only; granting later without reload; withdrawal (vendor opt-out calls, first-party cookie removal, reload), also from another tab; invalid, outdated and expired stored choices; one load per document across client-side navigation; leftover vendor cookies removed; the self-assessment and its result hand-off tracker-free under every choice; keyboard order, focus return, inert background, axe (WCAG 2.2 AA) and a 320 px phone layout |
| `assessment.spec.ts` | Landing page pathways and no photo workflow. All 12 "I know my season" choices reach their guides. Quick path: start, validation, `ok` / `needs-more-answers` / `tie` / `no-clear-match` results. Quick-to-full continuation with answers kept. Back and changing answers. Exit to the season picker. Keyboard-only completion. Neutral Set A/B labels with screen-reader names. axe on question and result screens. Mobile touch at 390 px. No non-GET or answer-bearing requests. Saved progress: off by default, opt-in, resume after reload, delete, and recovery from malformed, unknown-question and out-of-range saved data. Hero links on mobile; early-access wording |

The colour-picker fixture `e2e/fixtures/red-blue.png` is a generated
200×100 PNG (left half `#FF0000`, right half `#0000FF`), so sampled values are
exact.

### T14.8 customer journey checks

Run the isolated local suite with Node 24 and retries disabled.

```bash
npm run build:e2e
E2E_ALL_BROWSERS=1 npx playwright test --retries=0 --workers=4
```

- `journey.spec.ts` checks home actions, whole-card tool links, FAQ topics
  and focus after jumping within a guide. `mobile-navigation.spec.ts`
  covers both Tab directions, dismissal, pointer use and crossing 64rem.
- `enlarged-text.spec.ts` uses the Firefox western default font preference
  at 32px in a separate test worker. Confirm the computed body font size,
  intact hex labels, season names, usable controls and absence of horizontal
  scrolling at 375px and 768px. Other engines skip these two preference
  tests. Browser text sizing and page zoom are separate checks.
- `layout.spec.ts` checks the first painted swatch on all twelve guides.
  `results-sharing.spec.ts` also tests the assessment marker at 320×568
  and 375×812, keyboard disclosure, retained disclaimer, 44px targets,
  the tie summary and the colour at every cell of downloaded PNGs for all
  seven guide sizes. The quiz preview still exports a summary.
- `quiz-layout.spec.ts` requires both Quick and Full to fit at 375×812.
- Firefox's Playwright build rejects the clipboard-read permission request.
  Its isolated test profile enables native asynchronous clipboard access.
  Chromium still grants permissions and WebKit uses the existing stand-in.
  Real Safari clipboard and device behaviour still require manual checks.
- `tests/season-compare.test.ts` checks the guide PNG geometry for all
  seven sizes and for 18 and 20 colours. Those lengths leave a partial last
  row. Every swatch and hex code must stay in order and above the footer.
- Check free disk space before a full three-engine run. A nearly full disk
  interrupted WebKit tests during the T14.8 run.

#### Firefox axe crash

In Firefox, some axe scans failed with `frame.evaluate: Page crashed`. The
browser log showed Firefox's content process exiting on signal 11. This is
a Firefox/Playwright defect, not a Look Palette defect (Playwright 1.65.2,
axe-core 4.13.0). The trigger is a `<section aria-labelledby>`: Playwright
resolves its accessible name and axe runs in the same document. The order
does not matter. Name resolution happens through
`getByRole("region", { name })` or through `getByLabel()` on a page that
contains such a section. Minimal reproduction, with no application code:

```js
await page.setContent('<main><section aria-labelledby="h"><h2 id="h">Hi</h2></section></main>');
await page.getByRole("region", { name: "Hi" }).waitFor();
await new AxeBuilder({ page }).include("main").analyze(); // Page crashed
```

Each of these was safe in the same check: role lookups for other roles,
names given by `aria-label` or text, dialogs named by `aria-labelledby`,
CSS locators, and a reload between the lookup and the scan.

The affected tests now use `e2e/labelled-section.ts` in any document they
scan with axe. It finds the section with CSS and asserts the visible
section and its heading text, so the name is still checked. These tests use it:

- `results-sharing.spec.ts`: the assessment notice and the phone comparison
- `consent.spec.ts`: banner and preferences WCAG checks
- `color-picker.spec.ts`: the accessibility test, which uploads through a
  CSS locator. The keyboard test still checks the "Upload image" label.

Tests without an axe scan keep `getByRole("region", { name })`. Recheck
after a Playwright or axe-core upgrade, and do not use `getByRole("region")`
or `getByLabel()` in a document that a test scans with axe.

#### Open items outside T14.8

- WebKit, preview only: the newsletter confirmation and checkbox focus
  checks fail, and a synthetic product preview page overflows by 48px.
  All three also failed on `d6cd5fd`. Shop and newsletter stay gated off
  in production. Fix them in those workstreams.
- The open mobile menu makes the page behind it inert, but not the consent
  banner, which sits outside that container. The banner appears only in
  previews. Handle it with analytics activation.

### Running against a deployment

```bash
E2E_BASE_URL=https://<preview>.vercel.app \
VERCEL_AUTOMATION_BYPASS_SECRET=... npm run test:e2e
```

No server is started. The test that POSTs to `/api/subscribe` is skipped for
external targets. Do not point the suite at production: it only reads, but
production is covered by the smoke test.

### Cloudflare Workers build

```bash
LOOK_PALETTE_ENV=preview LOOK_PALETTE_SHOP_PREVIEW=1 npm run build:cloudflare
npm run preview:cloudflare -- --port 3200
SMOKE_EXPECT_NO_BACKEND=true SMOKE_EXPECT_NOINDEX=true SMOKE_EXPECT_SHOP_PREVIEW=true \
  SMOKE_EXPECT_NEWSLETTER_PREVIEW=true SMOKE_EXPECT_CONSENT_UI=true \
  npm run smoke -- http://localhost:3200
E2E_BASE_URL=http://localhost:3200 E2E_SHOP_PREVIEW=1 npm run test:e2e
```

Build from a checkout without `.env.local` (the build guard refuses
otherwise). The `cloudflare` CI job runs these steps. Against the deployed
staging Worker: `SMOKE_EXPECT_NOINDEX=true SMOKE_EXPECT_CONSENT_UI=true npm run smoke -- <staging URL>` and
`E2E_BASE_URL=<staging URL> npm run test:e2e`.

- `E2E_SHOP_PREVIEW=1` runs `shop.spec.ts` against an external target that
  serves the preview shop.
- `E2E_ALL_BROWSERS=1` adds Firefox and WebKit projects. The suite is tuned for
  Chromium: on 2026-12-05 the same Firefox/WebKit tests (clipboard, focus,
  colour picker upload) failed on both the Next.js build and the Cloudflare
  build, so compare the two rather than expecting a clean run.
- `tests/cloudflare-environment.test.ts`, `tests/cloudflare-worker.test.ts`
  and `tests/client-ip.test.ts` cover environment resolution, Convex
  isolation, shop gating, the Worker config (including query-string
  redaction), the build guard, the Worker's response headers and the
  static assets' `_headers` file.
- Add `SMOKE_EXPECT_SECURITY_HEADERS=true` to any smoke run against a
  Cloudflare target (local Worker, staging, production). Add
  `SMOKE_EXPECT_NO_NEL=true` for lookpalette.com (NEL is off for the zone
  since 2026-12-14; the production deploy workflow sets it). Not for
  `workers.dev`, where Cloudflare's own zone sends NEL headers.

### Staging report-only CSP (T14.6)

`e2e/csp.spec.ts` loads the main pages, runs the quick assessment to a
result and samples an image in the colour picker, and fails on any
`securitypolicyviolation` event. A control test injects a third-party image
to prove violations are detected. It runs only where the report-only header
is sent (a staging-target Worker) and skips everywhere else:

```bash
LOOK_PALETTE_ENV=preview LOOK_PALETTE_SHOP_PREVIEW=1 npm run build:cloudflare
node_modules/.bin/vite preview --port 3201 --strictPort &
E2E_BASE_URL=http://localhost:3201 npx playwright test e2e/csp.spec.ts
```

Re-run it against the deployed staging Worker before any decision to
enforce a CSP in production.

### Form routes and Convex form functions (T14.6)

`tests/forms.test.ts` runs `/api/subscribe` and `/api/contact` end to end
against the Convex functions (`convex-test`), with single Convex answers
mocked where a test needs them: identical answers for new and
already-listed addresses (status, body, cache header, one row), the 600 ms
response floor, concurrent identical submissions, content type and
same-origin checks, malformed, oversized and unexpected bodies, email and
field validation, source and UTM handling, generic errors that never echo
Convex or library messages, redacted error logs, the Convex rate limits
through the routes (per client, shared across instances, recovery, the
shared bucket for requests without a client address, route-rejected
requests not counted), duplicate contact messages, no IP stored, the
rollout states (no Worker secrets, pre-PR B Convex, enforcement) and no
secret in responses or logs.

`tests/forms-convex.test.ts` calls the Convex functions directly, as a
caller skipping the website would: the list of all public functions (fails
when a new one appears), form authentication before and after
`FORM_AUTH_REQUIRED`, failing closed without a deployment secret, secret
rotation, the newsletter gate with the form secret, uniform waitlist
results, Convex-side validation, per-client and overall limits with invalid
calls counted, contact duplicates and fingerprints, and the purge.
`tests/newsletter/convex-newsletter.test.ts` checks that all 13 newsletter
functions refuse while `NEWSLETTER_BACKEND_ENABLED` is off, even with the
right secret, and write nothing. `tests/api-isolation.test.ts` still covers
which Convex deployment each environment may reach.

### Notes

- Locally, Playwright reuses a server already listening on port 3100. Stop any
  old server after rebuilding, or the tests will run against stale output.
- Consent tests need a build with mock vendors: `npm run build:e2e` sets
  `LOOK_PALETTE_E2E_MOCK_ANALYTICS=1`, so the layout renders the consent
  manager with placeholder vendor ids. The tests answer every vendor request
  with a stub (`e2e/consent.spec.ts`), so nothing reaches Google, Microsoft or
  Meta. With a plain `npm run build` the banner is absent and they fail. They
  are skipped against an external `E2E_BASE_URL`: previews are `inert` and
  never load vendors.
- Analytics gating is decided when pages are **prerendered at build time**
  (the layout is static), not when `next start` runs. To check that the
  analytics test can fail, build and start with `VERCEL=1 VERCEL_ENV=production`
  and run `analytics.spec.ts` against it with `E2E_BASE_URL`. It fails as
  expected (verified 2026-12-02).
- WebKit and Safari: see "WebKit and Safari" below.
- `/palettes/Clear-Spring` returns 404 in production but 200 under
  `next start` on macOS, because the case-insensitive filesystem serves the
  prerendered `clear-spring.html`. The tests avoid case-variant URLs for this
  reason.

### WebKit and Safari

Investigated in T14 Phase 4 (2026-12-10). `E2E_ALL_BROWSERS=1` runs the
suite in WebKit too. Each difference falls into one of three kinds:

| Finding | Kind | Handling |
|---|---|---|
| "Fetch API cannot load …?_rsc=… due to access control checks" when a test leaves a page | Browser behaviour | WebKit reports each Next.js link prefetch it cancels because the page is navigating away. It arrives within ~2 ms of the navigation request, with or without Playwright routing, and the page's own `error` / `unhandledrejection` handlers never see it: no site code throws and visitors see nothing. The guard (`e2e/test.ts`) sets aside only that exact message, on WebKit, for a same-origin `?_rsc=` (or, for links that already have a query, `&_rsc=`, added in T15.3 for the shop's category and colour links) URL, within 1 s of a main-frame navigation, and records it as a `webkit-cancelled-prefetch` annotation. `guard.spec.ts` checks that other errors, and the same message with no navigation, still fail. |
| `grantPermissions(["clipboard-write"])` → "Unknown permission" | Automation limit | Playwright's WebKit can't grant clipboard access, and reading needs Safari's paste prompt. `allowClipboard()` (`e2e/clipboard.ts`) records what the site writes on WebKit, so the same assertions run; real copying is a manual check (below). |
| Tab skips buttons and links | Browser default | Safari's Tab reaches form fields only unless "Press Tab to highlight each item" is on; Option+Tab reaches everything. The keyboard-only assessment test failed the same way on the pre-T14 baseline (`4e723a7`). Keyboard tests use `tabKey()` (Option+Tab on WebKit); assertions are unchanged. The newsletter page's keyboard tests (unlaunched, T13) still use Tab and fail on `next start` WebKit. |
| A radio focused with the arrow keys isn't scrolled into view or `:focus-visible` | Site defect, fixed | The quiz's answers now track keyboard use themselves (T14 Phase 4 / 3b fix), so the focused answer shows a ring and clears the sticky bar. |
| `min-height` ignored on native `<select>` (22 px tall) | Site defect, fixed | The `.select` style draws a 44 px control. |
| Newsletter season `<select>` is 25 px tall in WebKit (preview builds only) | Site defect, out of scope | The unlaunched newsletter form's select ignores `min-height` in Safari, like the guide and picker selects did before `.select`. Fix when the newsletter is worked on (use `.select`). |
| Newsletter "subscribes with <season>…": the confirmation message is sometimes not focused (`toBeFocused()` receives "inactive", `newsletter.spec.ts` line 89) | Intermittent, open | WebKit only, preview builds (the newsletter is not launched). The signup itself succeeds; only the focus check fails. The failing season changes from run to run: Deep Autumn locally (2026-12-11, then 3/3 passes alone); Clear Spring and Cool Summer, then Clear Spring and Soft Summer, against staging `82205e1`. Not resolved: investigate with the keyboard tests above when the newsletter is worked on. |
| `/shop/<season>/product/<id>` overflowed by 48 px at 390 px | Site defect, fixed (T15.3) | Preview-only shop: a grid column didn't shrink around its illustration in WebKit. The product grid now uses `grid-cols-1` (`minmax(0, 1fr)`) and `min-w-0` on both columns. Verified with `E2E_ALL_BROWSERS=1` (shop spec, WebKit) and 0 px overflow at 375, 390 and 1440 in WebKit and Chromium. |

#### Manual Safari checks

Run on a real iPhone (Safari) and a Mac (Safari) against a preview
deployment before production. They cover what automation can't:

1. **Copy:** on a palette guide, "Copy link", then paste into Notes: the plain
   guide URL, no `?from=assessment`. Repeat from a quiz result, and with
   "Copy" on a colour-picker swatch and "Copy full palette".
2. **Quiz sticky bar (iPhone, upright):** the Back / Continue bar sits above
   the home indicator and Safari's toolbar, in both the compact and expanded
   toolbar states; scrolling to the end of a long question (hair colour)
   shows "Not sure" fully above the bar.
3. **Keyboard (iPhone with a Bluetooth keyboard, and Mac):** with full
   keyboard access on, Tab into the answers, use the arrow keys: each answer
   shows a focus ring and scrolls clear of the bar and the site header.
4. **Landscape iPhone:** the bar isn't sticky; Continue is below the answers.
5. **On-screen keyboard:** the email fields (home, analysis page, footer)
   stay visible above the keyboard while typing.
6. **Selects:** the palette-size and colour-format selects open the native
   picker, are easy to tap, and tapping them does not zoom the page (16px).
7. **Safe areas (`viewport-fit=cover`, T14.1):** in portrait, nothing sits
   under the home indicator (quiz bar, consent banner, footer); in landscape,
   text and controls clear the notch and rounded corners on both sides,
   while backgrounds (header, hero, palette artwork) may extend under them.
8. **Quiz navigation:** from the end of the hair-colour question, Continue
   shows the next question's heading below the site header; "Continue"
   with no answer shows "Choose an answer to continue" above the button.
9. **Download PNG:** saves or opens the share sheet from Safari.
10. **HEIC:** a photo straight from the camera roll in the colour picker
    (Safari usually converts it; record what happens, support is a deferred
    item).

None of these can be marked as passed from desktop emulation.

### Hydration readiness

`page.goto()` resolves on the `load` event, but React hydrates 5–21 ms
later on every build, production included (measured 2026-12-10). The
Cloudflare build loads client components as module scripts, and on the live
site the colour picker's upload input was usually not yet hydrated when
`goto` returned. An action that lands in that window hits HTML with no event
handlers. In the T13 production run, 13 tests failed for this reason without
retries and passed on retry.

`e2e/hydration.ts` closes the window without fixed delays:

- An init script installs a stub of `window.__REACT_DEVTOOLS_GLOBAL_HOOK__`,
  the integration point React's production builds call after every commit
  (the stub only counts commits; a real DevTools hook is wrapped, not
  replaced).
- After each navigation, the fixture waits (bounded, 10 s) for the first
  commit in the new document, and fails with the URL, ready state, whether
  React connected, the commit count and the script count.
- Responses that aren't `text/html` (API routes, `robots.txt`, the sitemap)
  and HTML without scripts are not waited on.
- Client-side navigations keep an already hydrated document; after a click
  that loads a new document (the quiz links are plain `<a>`), call
  `waitForHydration(page)`.

**Dependency on React's DevTools hook.** The barrier relies on React
calling `__REACT_DEVTOOLS_GLOBAL_HOOK__.inject()` and `onCommitFiberRoot()`.
That interface is used by React DevTools and has been stable for years, but
it is not a documented public API. After any React upgrade, run
`hydration.spec.ts` first: if the hook changes, every navigation fails with
"React did not hydrate within 10000 ms" and `reactConnected: false` in the
diagnostics, rather than tests passing silently. Fix the stub in
`e2e/hydration.ts`; do not raise the timeout or switch the barrier off.

The barrier can be switched off per spec with
`test.use({ hydrationBarrier: false })`. `hydration.spec.ts` does this for a
few controls a visitor may use the instant a page appears. A failure there is
a product issue (an early tap is lost), not test timing: report it
separately instead of retrying it away.

### Layout audit

`scripts/layout-audit.mjs` measures page height, where each page's key
content starts, horizontal overflow and text-column widths at 320×568,
375×812, 390×844, 768×1024, 1024×768, 1440×900 and 1920×1080, for the main
public templates, the account placeholder and all 12 palette guides. Guide
measurements start at the first painted swatch, including a separate
assessment-origin Soft Summer visit. Earlier reports used the section top
and should not be compared directly with these swatch coordinates.

```bash
npm run build && npx next start --port 3300   # or any running build
node scripts/layout-audit.mjs http://localhost:3300 <outDir> [--screenshots] [--browser=webkit]
```

It waits for `networkidle` and web fonts instead of fixed delays, and
pages that need it (the quiz) wait for their controls. `--screenshots`
adds first-viewport and full-page PNGs at 375×812 and 1440×900. Keep those
outside the repository; commit only `measurements.json` (T14 baseline:
`docs/evidence/t14/`). See DESIGN.md, "Checking work".

## Not covered by automated tests

- http→https and `www`→apex redirects. These are Vercel domain settings, not
  app code. Verified manually on 2026-12-02 (both 308 to `https://lookpalette.com/`).
- Form submission end-to-end (waitlist, contact). Covered by unit tests with a
  mocked Convex client and by the manual preview check in `DEPLOYMENT.md`.

## Known gaps found by T3

- **Fixed in T3:** converting picked colours from HSL or HSB to another format
  produced `NaN` (e.g. `hsb(NaN, NaN%, NaN%)`). Reproduced on production on
  2026-12-02. The picker now stores swatches as hex and formats them for
  display.
- **Fixed in T3:** the upload input was `display:none` (unreachable by
  keyboard); the format select, read-only textarea and per-swatch buttons had
  no accessible names; status messages were not announced.
- **Fixed:** keyboard sampling and labelled early-access fields are covered by
  the colour picker and accessibility suites.
- **Open, pre-existing:** `npm audit` reports 12 advisories, all in ESLint's
  dev-only dependency tree (`cross-spawn`, `brace-expansion`, `minimatch`). T3
  added none.
