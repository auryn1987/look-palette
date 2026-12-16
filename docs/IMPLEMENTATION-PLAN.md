# Look Palette v1.0 implementation plan

Last updated: 2026-12-14.

## Product direction

**Look Palette is a free, affiliate-funded seasonal shopping platform.** Its
primary product is seasonal fashion discovery and shopping recommendations.
The free 12-season self-assessment is an optional entry path for visitors who
don't yet know their season. It supports the shopping product and is not the
product itself.

Architecture principles:

1. **Two entry paths, equal standing.**
   - *I know my season*: pick one of the 12 seasons and go straight to its
     palette guide (and, later, shopping). No quiz, account or email needed.
   - *Help me find my season*: the free assessment, which ends on the same
     season pages.
2. **The 12 seasons are shared foundational data.** Palette guides, the
   assessment and the future shopping engine all read one season module
   (identity, slug, name, family, sisters and wheel order, plus palette
   swatches and neutrals).
3. **Person classification and product matching are separate.** The
   assessment's dimensions, evidence and profile vectors are heuristics for
   classifying a *person*. They live in the assessment module, and shopping
   never uses them. Product-colour matching is its own future engine, working
   from the shared palette data.
4. **The assessment is an independent, reusable module.** It is pure TypeScript
   with no UI, network or storage dependencies, and it outputs a season slug.
   Downstream features consume a slug and never depend on how it was chosen.
5. **Shopping never depends on the quiz or on an account.** A season slug,
   chosen or suggested, is the only input.
6. **Cost control.** The assessment runs entirely in the browser, with no AI
   or paid APIs. Paid-AI photo analysis is **deferred indefinitely**, and its
   endpoint stays disabled.
7. **Quiz complexity is capped.** It must not compete with the shopping
   roadmap for effort. See the scope limits in `SEASONAL-ASSESSMENT-SPEC.md`.
8. **Shopping is human-curated and automation-assisted** (decided
   2026-12-14, T15.2). Channel3 provides discovery, imagery, colour evidence
   and offers. Look Palette owns the seasonal method and the approval. The
   matching engine suggests seasons to reviewers; only a person's approval
   publishes a colourway.

### Product and engineering philosophy

Seasonal colour analysis and fashion suitability are fuzzy, subjective and
imperfect. The aim is the best practical online seasonal colour analysis and
shopping experience, not mathematically perfect classification. In-person
analysis under controlled light can see things an online system can't, and
Look Palette offers an accessible alternative built from:

- deterministic algorithms, colour science and computer vision;
- AI-assisted analysis and reasoning;
- human judgement and curation;
- empirical evaluation and continuous improvement.

Automate wherever it adds real customer value, and use human review where
uncertainty or accuracy demands it. Don't mistake numerical precision for
real-world accuracy: evaluations must allow for noisy source data,
subjective reference judgements and the overlap between neighbouring
seasons. Make proportionate, evidence-based decisions rather than chase
unattainable certainty. State limitations honestly without undermining
useful recommendations. Improve accuracy, automation and scale step by step.

## Milestones

| # | Task | Status | PR |
|---|---|---|---|
| T0 | Safety baseline: preview isolation, CI, analytics gating | Merged | #1 |
| — | Security: Next.js 16.4.6 / React 19.2.9 | Merged | #2 |
| T1 | Correct unsupported About claims | Merged | #3 |
| T2 | Remove the public photo-analysis API | Merged | #4 |
| T3 | Playwright browser-testing foundation | Merged (c8970aa) | #5 |
| T4a | Assessment specification and this plan | Merged (e6f041d) | #6 |
| T4b | Scoring engine and tests | Merged (5ff22ae) | #7 |
| T5 | Entry paths and interactive assessment UI | Approved for merge after review corrections; swatches v2026-12-02.1 approved (provisional) | #8 |
| T6 | Results, season comparison and sharing | Draft PR | — |
| T14 | Responsive layout and design consistency (incl. T14.1 desktop refinement, T14.2 legal layout and copy) | **Complete**, in production 2026-12-11 (82205e1) | #27, #28, #29 |
| T14.5 | Legal and privacy remediation | **Complete**, in production 2026-12-13 (062d728) | #31 |
| T14.8 | Accessibility and customer journey refinements | **Complete**, in production 2026-12-13 (22e4bce) | #33 |
| T14.6 | Privacy and backend hardening | **In progress.** PR A in production 2026-12-14 (d7e0a85); PR B (Convex authentication, persistent rate limits, newsletter backend gate) in production 2026-12-14 (d8e30de, Worker bf885323); enforcement (step 5) after the Vercel review, **deferred to after 2027-01-05** (owner, 2026-12-16) | #35, #38 |
| T14.7 | Selective educational imagery | **Complete**, in production 2026-12-14 (1b72a28) | #37 |
| T15.0 | Seasonal shopping plan | **Complete** 2026-12-14. Defined the initial catalogue, review scope and spending limits. | — |
| T15.1 | Synthetic Channel3 adapter prototype | **Complete** 2026-12-14. Local proof of exact colourway selection and bounded requests, not a live integration. | — |
| T15.2 | Controlled real-world Channel3 validation (private, local, bounded credits) | **Complete** 2026-12-14. API technically suitable; matcher not accurate enough to publish on its own. Results kept private. | — |
| T15.3 | Curated shopping catalogue: human approval gate, curation tool, offer policy (preview only, synthetic data) | **Complete**, merged 2026-12-14 (bfc7099). Preview only; production shopping stays off. | #40 |
| T15.4 | Storage, server-only Channel3 provider, usage caps, fresh offers, staging validation, commercial readiness (plan below) | **Complete** 2026-12-15 (#41–#54; production shopping off). Live staging validation passed. **T15 closed 2026-12-16**: temporary staging and development configuration removed and verified. See `T15-COMPLETION-REPORT.md`. | #41–#54 |
| T16 | Content, capsules and newsletter readiness: editorial workflow, SEO and internal linking, editorial seasonal capsules, first content batch, newsletter readiness (no activation), maintenance | **Closed** 2026-12-16 (technical development complete; `T16-COMPLETION-REPORT.md`). January newsletter approved editorially and visually, subject to its sending requirements (#63). Content and capsule stay unpublished drafts, on staging for review since 2026-12-16. Product-backed capsules and newsletter activation moved to T17 | #56–#63 |
| T17 | Final launch readiness: production catalogue, initial catalogue creation, product-backed capsules (`T16-PLAN.md` T16.6), newsletter activation requirements (`T16-COMPLETION-REPORT.md` §4), usage alerts, production configuration, legal publication, launch copy, SEO, launch checklist, then a separate production approval | **Plan accepted** 2026-12-16 (`T17-PLAN.md`). **Development frozen until 2027-01-05**; owner decisions D1–D6 on return | #64 |

Each task is its own draft PR. Nothing merges or deploys to production without
explicit approval for that step.

### T4: assessment rubric and scoring engine (revised)

T4 is split into two reviewable steps:

- **T4a: specification (#6).** Gap analysis of the existing 8 questions,
  the scoring rubric, the 12 season profiles, the question framework and the
  decision rules. Docs only.
- **T4b: engine.**
  - `src/lib/seasons/` is the shared 12-season identity and palette data
    module, built from existing palette data.
  - `src/lib/assessment/` holds the question bank (data), the person profiles,
    and scoring and explanation, as pure functions.
  - Vitest tests: all 12 outcomes, plus non-idealised, mixed and uncertain
    fixtures; missing and conflicting answers; ties; boundaries; determinism;
    no default season; and a sensitivity analysis of questions, weights and
    thresholds.
  - The dormant `seasonal-analysis-tool.tsx` is not wired up. It is deleted
    in T5 when the new UI replaces it.

### T5: entry paths and assessment UI

Delivered in the T5 PR:

- **Routes.** `/tools/seasonal-color-analysis` is kept as the canonical
  landing page, with both pathways and the 12-season picker
  (`#choose-your-season`). `/tools/seasonal-color-analysis/quiz` is the new
  assessment and is `noindex, follow`. Palette guides are the destinations
  for people who know their season.
- **Quiz.** Quick (7) and full (14, plus follow-ups) paths. Quick answers
  carry over to the full path. Progress, Back/Continue, "Not sure"
  everywhere, native radio groups, focus moved to each new step, and an "I
  already know my season" exit.
- **Results.** "Your suggested season", plus tie, no-clear-match and
  needs-more-answers states, alternatives, characteristics in words, and the
  approved disclaimer. No numbers.
- **Privacy.** Scoring runs only in the browser. "Save progress on this
  device" is off by default, and saved answers can be deleted.
- **Copy.** The photo-workflow copy is gone from the landing page, FAQ,
  homepage and footer.
- **Swatches.** Versioned tokens and `docs/SWATCH-SPEC.md`, which needs
  approval before public release.

Original scope:

- `/seasons` (or similar) offers "I know my season" (a 12-season picker) and
  "Help me find my season".
- Quick (7 questions) and comprehensive (14 questions, with up to 3 adaptive
  follow-ups) assessment flows using the T4 engine.
- Includes visual swatch comparisons, "Not sure" on every question,
  keyboard and mobile accessibility, and optional `localStorage` progress
  only.
- Playwright coverage, using the T3 foundation.
- Replaces the dormant tool and the "Join early access" framing on
  `/tools/seasonal-color-analysis` (the copy change needs approval).

### T6: results, comparison and sharing

Delivered in the T6 draft PR:

- **Hand-off.** Result links go to `/palettes/<slug>?from=assessment`. The
  guide shows a dismissible "Suggested by your self-assessment" banner with
  the approved disclaimer. Dismissing removes the marker from the URL. Direct
  visits and the season picker never show it.
- **Comparison.** "Compare close seasons" puts two palettes side by side:
  undertone, depth and clarity, the best colours, the neutrals, the biggest
  difference, and links to both guides. The characteristics come from each
  season's canonical family and dominant (`@/lib/seasons/compare`), never
  from the assessment profiles. Which seasons are offered comes from the
  engine's own sets (primary, tied, alternatives), then the sister and wheel
  neighbours. Ties and unclear results never get a primary.
- **Sharing.** The Web Share API where available, otherwise copy-link, with a
  selectable-link fallback when the clipboard is blocked. Shared URLs are
  the plain guide URL, with no origin marker.
- **Download.** A 1080×1350 PNG drawn on a canvas in the browser.
- **Fix.** Tie notes no longer say "X rather than Y", which implied a
  primary.

Original recommended scope:

1. **Results that hand off to the guides.** The quiz result links to
   `/palettes/<slug>?from=assessment`. The guide shows a small dismissible
   "Suggested by your self-assessment" banner with the approved disclaimer.
   The query carries the slug context only, never answers.
2. **Close-season comparison.** A side-by-side view of the suggested season
   and one alternative or wheel neighbour, showing best colours, neutrals and
   the characteristic that differs most. It uses `@/lib/seasons`
   (neighbours and sisters) and palette data only, never assessment
   profiles.
3. **Season-only share links.** Use the Web Share API where available, and
   copy-link otherwise. The shared URL is the palette guide URL.
4. **Optional palette download.** A PNG generated in the browser (canvas)
   from the season's best colours and neutrals, with nothing uploaded.
5. **Tests.** Playwright coverage for the hand-off banner, comparison,
   share-URL contents (no answers), download, and keyboard and mobile use.

Out of T6: shopping or Channel3, accounts, AI photo analysis, and new quiz
questions.

Earlier outline:

- Shows the primary suggestion and alternatives, an explanation, and the
  characteristic summary (warm/cool, light/deep, soft/bright, contrast).
- Shows swatches, neutrals and combinations, with links to the existing guides.
- Neighbouring-season comparison.
- Share links carry the season slug only (e.g. `/palettes/soft-summer?from=assessment`),
  never answers.
- Optional client-side palette image download.

### Seasonal shopping (T15)

Seasonal shopping is the primary product. It stays **preview-only** (every
`/shop` route 404s in production) until a separate launch approval.

**Direction (owner, 2026-12-14, after T15.2).** The first release uses a
human-curated, automation-assisted catalogue:

- Channel3 is the initial provider (discovery, imagery, colour evidence,
  offers).
- Each colourway is identified by its own provider product id. Substituted
  or unverifiable colourways are rejected.
- Offers must be for exactly that colourway, verified in stock, new, and from
  an approved merchant. No second-hand listings.
- A person confirms the imagery and colour, then approves one or more seasons
  (independently of the engine's suggestions) or rejects the colourway.
- Unreviewed colourways never appear to customers.
- Extended garment references stay off. No shade merging. No threshold
  changes based on the small T15.2 sample.
- Matcher improvements are tracked in `SHOP-MATCHING-BACKLOG.md` and must be
  validated on an independent holdout set.

**T15.3 scope** (complete, bfc7099; preview only, synthetic data): the curation gate in the
catalogue, a local curation tool, the offer policy, the shop pages switched to
approved colourways, and the WebKit product-page overflow fix. See
`SHOP-ARCHITECTURE.md`.

Human curation is the initial quality control, not a permanent rejection of
automation: as the matcher improves (backlog), it can take on more of the
work.

### T15.4 plan: from curated preview to a working commercial shop

Built and tested with **synthetic data** while Channel3's written answers are
pending. No real Channel3 data is stored until retention is permitted in
writing. Each step is its own small PR, preview only.

| Step | Scope | Depends on |
| --- | --- | --- |
| a. Storage interfaces (**done**, `1c80269`) | Provider-independent `CatalogueStore` (curated colourway ids, category, provider) and `CurationStore` (decisions plus an append-only history). Each field is classed as **ours** (ids, decisions, notes) or **provider-derived** (titles, images, colours, offers); only "ours" may be persisted until permission arrives. File and in-memory adapters; the shop and curation tool move onto the interfaces. | — |
| b. Convex adapter (**implemented**, not deployed) | Tables for colourways, decisions and history; server-only access using T14.6's server-authentication pattern. | T14.6 PR B merged and released (**met** 2026-12-14). No changes to T14.6's files or ongoing work. |
| c. Server-only Channel3 provider (**implemented**, synthetic only, not activated) | A server-only module (the `server-only` package isn't installed; tests check nothing imports it and it has no client directive): free product detail for approved colourway ids only; requested colour must equal `variants.selected` and the returned id; 404 → unavailable; offer policy (`offers.ts`); timeouts; no visitor identifiers sent. Tested with hand-written synthetic payloads in the documented shape. The "no Channel3 in `src/`" test narrows to that one module, and to the variable name only. | a |
| d. Usage enforcement (**implemented**, on dev Convex 2026-12-14, kill switch off; limits in `SHOP-ARCHITECTURE.md` §5.3) | Persistent daily request and monthly credit counters with hard caps that fail closed, a kill switch, and a check before every call. Search stays a curation-time action, never a page-load action. | b, c |
| e. Fresh offer verification (**implemented**, synthetic only) | Offers fetched for each page request, no cache (Channel3 requires a refresh before display); exact colourway, new, in stock, approved merchant, USD price and HTTPS buy link required; a failed or stale check hides the offer and, with it, the card (`SHOP-ARCHITECTURE.md` "Fresh offers"). | c, d |
| f. Private staging validation (**code ready**; live run pending approvals, `SHOP-ARCHITECTURE.md` §5.2a) | Shop flag and Channel3 key on the **staging Worker only**, a small approved set of colourways, and a checklist (identity, offers, caps, kill switch, 404s in production). | Channel3 permission; owner approval for live calls |
| g. Commercial readiness (**complete** 2026-12-15) | Merchant policy, operations runbook, draft Terms, Privacy and disclosure text (`SHOP-MERCHANT-POLICY.md`, `SHOP-OPERATIONS.md`, `legal-review/SHOPPING-AMENDMENTS-DRAFT.md`), display names (#52), entry points and pagination (#53). Publication, alerts and production approval move to T17. | f; legal track |

For step c, filter by active catalogue membership and seasonal approval, then
paginate the eligible products with a hard page-size limit before requesting
details. Recheck evidence and offers before display. Use synthetic responses
until live staging is authorised.

Before affiliate shopping launches, evaluate moving off the Vercel Hobby plan
(it is non-commercial).

## Accessibility follow-ups: v1.0 launch requirements

Found by T3 (see `docs/TESTING.md`). Both are **launch requirements** for
v1.0 and are tracked here until resolved.

1. **Colour picker:** the canvas can only be sampled with a mouse or touch.
   Add a keyboard alternative, e.g. a focusable crosshair moved with the arrow
   keys and Enter to sample, or a grid of sample points.
2. **Email fields** (early-access and footer forms) rely on placeholder text.
   Add a visible or visually hidden `<label>`.
3. **Swatch alternatives.** Swatches are shown by colour alone. Hex codes
   appear on the guides and in the downloaded PNG, but there are no colour
   names. Add plain-language names (e.g. "dusty rose") to the palette data,
   and show them with the swatches, for visitors who can't tell some colours
   apart.

Found by T6 (not a launch blocker, but should be fixed):

- The guide pages' `.eyebrow.text-accent` labels (e.g. "Summer" above
  "Palette Description") fail axe `color-contrast`. T6's own regions pass
  axe.

## T14 closeout: responsive layout and design consistency

**Complete (2026-12-11).** Owner-approved; includes T14.1 (desktop
refinement and staging QA fixes) and T14.2 (legal page layout, colour picker
intro, tie-note wording). Design rules: `DESIGN.md`.

| | Merge | Staging |
|---|---|---|
| T14 | #27, `69fc5bb` | `66b934bb` |
| T14.1 | #28, `132738a` | run 48539689117 |
| T14.2 | #29, `82205e1` (CI 48681188523) | run 48682642578, Worker `a9881b03-1acb-4bcb-aa0a-f620444072a2` |

**Production:** run 48684485722 (owner-approved in GitHub), Cloudflare
Worker `look-palette` version `62d036af-354a-4149-9aa4-6cac0df74e64`, tag
`82205e1`, 2026-12-11 00:48 UTC. Previous version `2c4b91b9` (`fabbe52`) is
the rollback target.

Production validation (2026-12-11, retries disabled):

- Smoke: in-workflow pass; hosted 53/53.
- Playwright against lookpalette.com, Chromium and WebKit: 694 passed,
  0 failed, 218 skipped (per browser: consent 28, newsletter 39, shop 41,
  routing 1, which don't apply to production).
- Browser probe, Chromium and WebKit, 375×812 and 1440×900, 12 pages (home,
  palette index, two guides, analysis, quiz, colour picker, FAQ, privacy,
  terms, about, blog article): no horizontal overflow, one H1, no third-party
  requests, no `/cdn-cgi` requests, no cookies, no consent banner, no
  GA/Clarity/Meta scripts. Grids: home seasons 2 / 3 columns, swatches
  4 / 8. Legal section headings 20 / 24 px on the H1's left edge. New colour
  picker intro live.
- Disabled: `/newsletter*` and `/shop*` 404; newsletter API POST 404 (GET
  405, like other POST-only routes). Analytics suspended.
- Production Convex unchanged by the release: tables `waitlist` (189) and
  `contactMessages` (26), functions `contact:submit` and `waitlist:subscribe`
  only, no environment variables. (Waitlist was 188 at T13; the extra record
  is a site signup of 2026-12-10 02:41 UTC.)
- Production Worker: only the `CONVEX_PROD_URL` secret (no Brevo
  credentials), no Cron Triggers (schedules API: empty). No email sent.
- Preview-only: the duplicate guide signup form (newsletter + footer)
  appears only in preview builds; production renders one form.

Open follow-ups (not T14 blockers):

- WebKit: newsletter keyboard tests, the intermittent newsletter
  confirmation-focus test, and the shop product-page overflow
  (`docs/TESTING.md`, WebKit table). Newsletter and shop are not launched.
- Deferred enhancements below.
- **Real-device checks: not yet verified.** None of the iPhone Safari checks
  in `docs/TESTING.md` ("Manual Safari checks") has been run on a device:
  quiz bar vs toolbar and home indicator, consent banner inset, landscape
  notch, select zoom, clipboard success, PNG download, HEIC, on-screen
  keyboard with the email field. A look at the legal pages on a phone is
  also outstanding.
- Newsletter launch gates (`docs/NEWSLETTER.md` §11) all remain open.

## T14.6 privacy and backend hardening

**In progress.** Scope, decisions and evidence:
`docs/legal-review/T14.6-PROPOSED-SCOPE.md`. T14.6 closes only once
production Convex authentication is enforced and verified (PR B).

**PR A (website routes): complete.** Squash-merged as `d7e0a85` (#35, head
`4c5ad03`).

- Staging 2026-12-14: Worker version `511ec427` (`38ad1c1`), deployed by the
  normal workflow with a temporary branch rule, since removed.
- Production 2026-12-14: owner-approved run `49194015502`, Worker version
  `61e434d3` (rollback: the previous version, `22e4bce`). Workflow smoke and
  an independent smoke run passed with the security-header and NEL checks.
  Browser probes on desktop and mobile: no off-site, RUM or beacon
  requests, no cookies, no page errors. Privacy Policy NEL wording (option B)
  published, "Last updated" 14 December 2026.
- Production Convex unchanged: waitlist 189, contact 1, functions
  `contact:submit` and `waitlist:subscribe` only, no environment variables.
  Convex was not deployed. Vercel's Git integration built `d7e0a85` as the
  rollback deployment, as for every push to `main`; it serves no traffic.

**Open:**
- Stored Workers Logs redaction (owner dashboard check); live-tail
  redaction is verified.
- 15 synthetic records in dev Convex awaiting deletion in the dashboard
  (7 from PR A, 8 from PR B, IDs in the scope document; the CLI cannot
  delete single documents without deploying a function).
- Until PR B is enforced (step 5): the Convex form mutations accept calls
  without the server secret. Since the PR B production Convex deploy they
  return a uniform result (no enumeration) and are rate-limited.
- PR B in production 2026-12-14: Convex (step 3) and Worker `bf885323`
  from `d8e30de` (step 4, run `49230348017`; rollback `d08e2f11`). New
  production `CONVEX_SERVER_SECRET` and `RATE_LIMIT_KEY_SECRET`; §3.3
  amendment published; per-visitor limits active; newsletter gate closed.
  Evidence and its limits: `docs/legal-review/T14.6-PROPOSED-SCOPE.md`,
  "PR B production release".
- Step 5 (closes T14.6): `FORM_AUTH_REQUIRED=true` on production Convex
  after the 20 December Vercel review, with separate approval; then verify
  forms still work and calls without the secret fail.
- PR B design: authentication with an enforcement switch (enforced after the
  20 December Vercel review), separate HMAC client-key secret where
  practical, persistent rate limits, newsletter backend gate, exact
  production Convex scope for approval, §3.3 amendment published with it.

## T14.8 accessibility and customer journey

**Complete.** Merged as `22e4bce` (#33) after the independent review
(`bff9685`, approved for staging), the accepted corrections (`d8f0707`) and
a sync with T14.5 (`b516794`). The T14.5 claim register now has a T14.8
wording section (`docs/legal-review/LEGAL-CLAIM-TRACEABILITY.md`).

- Staging 2026-12-13: Worker version `d6f8261e`. 53 smoke checks passed. On
  the deployed Worker, Chromium passed 359 tests and Firefox and WebKit
  passed 320 T14.8 tests, with no failures.
- Production 2026-12-13: owner-approved run `49102097474`, Worker version
  `92b159ae`, smoke checks passed. Read-only browser checks of the T14.8
  journeys passed 74 of 74. `/shop` and `/newsletter` return 404, and there
  is no consent banner or tracker.
- Deferred and accepted (TESTING.md):
  - Preview-only WebKit failures: newsletter keyboard focus, intermittent
    newsletter confirmation focus, and a 48px overflow on a shop preview
    product page. All were also present on `main` before T14.8.
  - Making the consent banner inert while the mobile menu is open. Handle it
    with analytics activation.
  - Mid-word wrapping at very large text sizes.
  - The guide PNG without the season subtitle.
- Physical-device acceptance is still outstanding:
  - iPhone Safari: menu scroll lock and rotation, the safe area around the
    sticky quiz bar, and saving the PNG.
  - Safari "aA" and Android system font scale.
  - VoiceOver: breadcrumbs, "About this result" and the menu with an
    external keyboard.
  - Clipboard on real devices.

T14.8 closes the general website layout and customer journey phase. T14.6,
T14.7 and T15 are separate tasks.

- Contain menu focus, restore it on dismissal and clear scroll locking on
  rotation. Reflow swatches, season cards, article links and quiz controls
  when the browser default text size increases.
- Keep both assessment choices visible, show the distinguishing palette
  characteristic for ties, and preserve the approved disclosure behind
  "About this result" on assessment-origin visits.
- Offer guide shortcuts and generate the selected 16–64 colour PNG locally.
  Quiz summaries and clean guide URLs keep the T6 behaviour.
- Shorten repeated instructions and improve discovery actions, FAQ topic
  navigation, article breadcrumbs, the picker toolbar and footer signups.
- See TESTING.md for the regression checks and real-device limitations.
  Keep the image refresh, legal and backend workstreams independent.
  Shop and newsletter launch work and blog redesign remain deferred.

## T14.7 selective educational imagery

**Complete.** Owner-approved [PR #37](https://github.com/auryn1987/look-palette/pull/37)
merged as `1b72a28` on top of `e0ae79b`, retaining T14.6 PR A. The
15 approved gallery images include the final Muted Cool Auburn. The Cool
Summer portrait uses the same bytes as Cool Light Brown. The other 251
public images are unchanged. The release also adds AI disclosure, clarifies
educational examples and records generation guidance in DESIGN.md.
Responsive variants remain deferred. The owner accepted the file sizes.

- Required checks passed on the PR ([49204331481](https://github.com/auryn1987/look-palette/actions/runs/49204331481)) and main
  ([49205338909](https://github.com/auryn1987/look-palette/actions/runs/49205338909)). Local validation included 583 unit and policy
  tests, 468 Chromium passes, 77 focused cross-browser passes and 196
  WebKit layouts. Local browser runs had retries disabled.
- Staging run [49205362666](https://github.com/auryn1987/look-palette/actions/runs/49205362666), Worker `c512e526-fab9-46dd-9b10-34d3cce84d62`,
  passed 57 smoke checks. Staging Chromium passed 378 with
  111 configuration skips and retries disabled.
- Production run [49206316413](https://github.com/auryn1987/look-palette/actions/runs/49206316413), Worker `d08e2f11-981d-464d-a358-fbc8eeeaca1c`,
  passed 61 smoke checks. Previous production commit was `d7e0a85`.
- Verified 2026-12-14 14:37 AEDT. On both deployments, Firefox checked the
  disclosure on 12 guides and three portrait grids at 375px and 1440px,
  covering 58 image placements. The square phone and index crops and
  desktop 4:3 picker crops retained the face and hair.
- All 16 production AVIF URLs matched the approved SHA-256 values on
  ordinary GETs, repeated Melbourne edge hits and requests carrying the
  pre-release ETags. Each old validator received HTTP 200 with the new
  bytes. See [delivery evidence](evidence/t14.7-images.json).

## Legal remediation task (separate from T14)

A separate task, not part of any layout or design milestone. The owner
intends to update the legal documents before commercial launch, and
preferably sooner. Recorded 2026-12-11 (T14 final refinements).

T14 changed only the layout of
`/privacy-policy` and `/terms-and-conditions`; the legal text, numbering,
links and metadata are unchanged and still come from
`look-palette-main/src/routes/*/+page.svelte`. Both documents need a
substantive review, with professional advice, **before commercial launch**
(affiliate shopping), because they describe a different business from
Look Palette's intended affiliate model:

- **Terms:** "Purchase Services" and products "listed for sale through the
  Website" (clause 1), registration and member accounts (clauses 3–4),
  purchase, returns, warranty and delivery (clauses 5–7). Look Palette has no
  accounts and sells nothing directly; purchases happen on retailers' sites.
- **Terms, template placeholders:** clause 14 names "the President of the
  30", "held in 30, Australia" and "If 30 have elapsed"; these were never
  filled in.
- **Terms, structure:** the Affiliate Disclosure is appended after clause 18
  with its own "1. About The Website" heading, so two sections share that
  name.
- **Privacy Policy:** clause 2(b) mentions processing "product or service
  order[s]" and collecting "financial or credit card information"; see also
  the clause-by-clause gaps in `docs/PRIVACY-REVIEW.md` §1 (analytics,
  overseas recipients, contact address, local storage).

Do not edit the legal text as part of design or layout work.

**T14.5: complete (closed 2026-12-13).** The audit, issue register,
research, approved owner decisions and review history are in
`docs/legal-review/` (start with `CHANGES-AND-PUBLICATION-BLOCKERS.md`).
PR #31 renders the new Privacy Policy and Terms of Use from
`content/legal/*.md` at the existing URLs (`/privacy-policy`,
`/terms-and-conditions`; footer label "Terms of Use"), removes the legacy
legal sources and the appended Affiliate Disclosure, and adds collection
notices with a Privacy Policy link to the waitlist and contact forms. The
texts are AI-drafted and owner-approved; they have not been
professionally reviewed.

| Step | Commit / run | Result |
|---|---|---|
| Merge | #31, squash `062d728`; main CI run 49096903034 | Passed |
| Staging | run 49096914410, Worker `adf1e050-dfcb-4f40-b969-91aeff1ea77d` | Smoke test and browser probe passed |
| Production | run 49097697253 (owner-approved in GitHub), Worker `look-palette` version `6f45aeff-7237-405c-ae7c-164a36614dd7`, 2026-12-13 10:22 UTC | Smoke test passed; verified below |

**Published versions:** Privacy Policy and Terms of Use, "Last updated"
**December 13, 2026** (effective on publication, 2026-12-13). Source:
`content/legal/privacy-policy.md` and `content/legal/terms-of-use.md` at
`062d728`.

**Production verification (2026-12-13, read-only, no forms submitted):**
both pages render with the correct titles, section counts (15 and 14),
date and operator wording (LOOK PALETTE and VIA VENTURES, ABN 38 181 104
715, sole trader); none of the retired clauses or review markers appear;
the footer label is "Terms of Use"; the waitlist notice (footer and page
forms) and the contact notice appear with policy links on desktop and
mobile. Ordinary visits set no cookies, make no third-party requests,
write no browser storage, load no trackers, send no beacons and show no
consent banner. `/shop` returns 404 and the newsletter is not shown.
The release changed no feature flags, API routes, Convex code or
Cloudflare configuration; Convex was not deployed and Vercel is
unchanged. The claims in the policy match this behaviour (B-6 closed).

**Open after T14.5:**
- NEL: resolved in T14.6 (C7, 2026-12-14).
- Backend and Cloudflare hardening: T14.6, in progress (see above).
- Professional legal review before commercial launch (Privacy Act
  applicability, operator identification, Terms §11–§12) and the
  commercial-launch checklist (`docs/legal-review/COMMERCIAL-LAUNCH-LEGAL-CHECKLIST.md`).

## Deferred enhancements (T14 staging QA)

Accepted by the owner on 2026-12-11 as not needed for T14. Each is a
candidate for a later milestone, not current scope:

- **Colour picker Reset undo.** Reset clears the image and colours at once
  (it announces the reset and moves focus to Upload). Consider an undo
  toast or confirmation.
- **Responsive gallery images.** Guide gallery images are single 1024px
  files (~90 KB) with no `srcset`, shown in ~160px slots on phones. Add
  resized variants and `srcset`/`sizes`.
- **Slimmer header on short landscape screens.** The sticky header is 77px
  (~20% of a 375px-tall screen).
- **Remember the palette size** (16 / 64 colours) across guides, e.g. in the
  URL or local storage.
- **Personalised result sharing.** Copy link and Download PNG share the
  palette guide, not the assessment result. Any result link must keep
  answers out of the URL (see T6).
- **Full-screen assessment comparisons** for the "hold near your face"
  questions on phones.
- **HEIC support** in the colour picker: record what Safari does with a
  camera-roll photo (`docs/TESTING.md`, manual checks), then decide.

## Decisions log

- 2026-12-03: **privacy incident.** Production analytics received
  self-assessment answers: Clarity (via a GA form-interaction attribute on
  option-encoding inputs), GA4 (the first answer, via `form_start`), and Meta
  (question and option ids on every button click). Response: GA4, the Meta
  Pixel and Clarity are **suspended site-wide** until consent management
  ships, and the self-assessment is **permanently tracker-free** (it runs only
  in a document that has never shown another page). No answer-level analytics
  events, ever.

- 2026-12-02: paid-AI photo analysis is **deferred indefinitely**. The v1.1A
  milestone in `docs/DEPLOYMENT.md` no longer applies. Optional in-browser
  colour sampling, with no upload, may be reconsidered after the core
  shopping experience is established.
- 2026-12-02: the T4a rubric was approved with amendments; see the spec,
  section 9.

## Open product decisions

1. Privacy policy: mention that optional quiz progress can be stored in the
   browser (no server storage). This is legal copy and needs approval.
2. Header call to action: "Get Early Access" could become "Find your season"
   once the assessment is public.
3. Whether the "Get Early Access" email capture stays once the assessment is
   live. It must remain optional.
