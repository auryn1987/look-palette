# Privacy review, proposed policy wording and incident closeout

Prepared 2026-12-04 for owner and legal review. **Nothing here is live.** The
published policy (`look-palette-main/src/routes/privacy-policy/+page.svelte`,
served at `/privacy-policy`) is unchanged. This is not legal advice: items
marked **[Legal]** need a qualified adviser, and items marked **[Owner]** need
the owner's decision.

Baseline facts (verified 2026-12-04 unless stated):

- Production `dpl_DA6HqU6zmmVrSfRcTsdw8RGWWwKY` loads no GA4, Clarity or Meta
  script on any page. A browser probe on desktop and mobile found zero
  third-party requests and zero cookies, including on the self-assessment and
  the `?from=assessment` hand-off.
- Data Look Palette stores itself (Convex, production): `waitlist` (email,
  source, optional UTM fields) and `contactMessages` (first name, last name,
  email, message). Hosting: Vercel. Both providers process data outside
  Australia (United States, per their documentation — **[Legal]** confirm
  regions).
- Consent management (#11) and accessibility (#12) are draft PRs. Analytics
  stay suspended until the owner approves restoring them.

## 1. Gaps between the current policy and the implementation

| Clause | Current text | Problem |
|---|---|---|
| 10(d) | "the analytics and advertising tools … may record general information about how you use our pages, including the assessment page" | **Inaccurate since PR #10.** The assessment never loads them, and with #11 neither does the page it hands off to. Must be replaced before or with any analytics restoration. |
| 10(b) | Cookies "may be used to serve relevant ads … such as Google Adwords"; "you can choose to reject cookies by changing your browser settings" | Names a service not in use; omits GA4, Clarity (session replay) and the Meta Pixel; describes no consent choice. |
| 10(a) | "used in an aggregated manner" | Clarity records individual sessions (replays). Not aggregate-only. |
| 2(b) | phone, address, "financial or credit card information", product orders | Not collected today. Over-broad collection statements are a transparency risk. **[Owner]** keep or trim. |
| 5(a) | "only supplied to a third party when it is required for the delivery of our services" | Meta Pixel (advertising measurement) is not required to deliver the service. |
| 5(d) | overseas recipients "may include … WORLDWIDE" | APP 8 / APP 1.4(g) expect likely countries to be named where practicable (US for Vercel, Convex, Google, Microsoft, Meta). **[Legal]** |
| 7(a) | contact address "hey@LOOK PALETTE"; "a small administrative fee may be payable" | Broken address. APP 12.8: no charge for *making* a request; any access charge must not be excessive. **[Legal]** |
| — | (absent) | No mention of local storage for the consent choice or saved quiz progress; no withdrawal method; no retention periods; no affiliate-link disclosure (needed before Channel3). |
| 1(a) | "We adhere to the Australian Privacy Principles" | **[Legal]** confirm whether the Privacy Act applies (small-business exemption) and whether GDPR/UK GDPR apply to EU/UK visitors. The promise binds either way. |

## 2. Proposed wording (replaces clause 10; other clauses need the edits in §1)

> **10. Our website**
>
> **(a) Information your browser sends.** When you visit lookpalette.com, our
> hosting provider (Vercel) receives technical information such as your IP
> address, browser type and the page requested, to deliver and secure the
> site.
>
> **(b) Your privacy choices.** Optional analytics and advertising tools are
> **off unless you turn them on**. When you first visit, you can choose
> *Accept all*, *Reject all*, or choose each category. You can change or
> withdraw your choice at any time from **Privacy choices** at the bottom of
> every page.
>
> - **Analytics — Google Analytics 4 (Google) and Microsoft Clarity
>   (Microsoft).** Google Analytics counts visits and the pages used. Clarity
>   records how pages are used — clicks, scrolling and page content — as
>   session replays, so we can find problems. Advertising features in Google
>   Analytics are switched off.
> - **Advertising — Meta Pixel (Meta Platforms).** Tells Meta that you
>   visited and which pages, so we can measure our advertising on Facebook
>   and Instagram.
>
> These providers may set cookies and process data in the United States.
> Their own policies apply to how they use it: [Google], [Microsoft],
> [Meta]. We store your choice in your browser (not in a cookie) and ask
> again after 12 months or if these services change.
>
> **(c) Withdrawing consent.** When you turn a category off, we tell its
> services to stop, remove the cookies they stored on lookpalette.com, and
> reload the page so they stop running. Information already sent before you
> withdrew is held by those providers under their own retention settings
> (see clause 10(e)). Cookies these services keep on their own websites (for
> example facebook.com or clarity.ms) can only be removed through your
> browser settings.
>
> **(d) The seasonal color self-assessment is always tracker-free.** It runs
> entirely in your web browser. It does not use photos or an account, and
> your answers are not sent to us or anyone else. Analytics and advertising
> tools **never** run on the self-assessment, whatever your privacy choices,
> and they do not run on the page that shows your suggested palette straight
> afterwards; they can start again from the next page you open. Saving your
> progress is optional and off by default. If you turn it on, your answers
> are stored in your browser's local storage on that device only. You can
> remove them by choosing "Delete saved answers", turning saving off, or
> clearing your browser's storage.
>
> **(e) Retention.** [**Owner** to fill after dashboard changes: e.g. Google
> Analytics event data 2 months; Clarity recordings 30 days; Meta per Meta's
> terms.] Waitlist emails are kept until you unsubscribe or ask us to delete
> them; contact messages for [period].
>
> **(f) Links to other websites** — keep current 10(c). Add before Channel3
> launches: *"Some product links are affiliate links: we may earn a
> commission if you buy through them, at no extra cost to you. Retailers'
> own privacy policies apply on their sites."*

Also replace clause 7(a)'s address with a working one (**[Owner]**), and add a
"Last updated" date.

## 3. The 2–3 December analytics exposure (separate from the policy update)

Facts from the 2026-12-03 investigation (not re-examined; no visitor data or
recordings were opened for this document):

- **Window:** T5 deploy, 2026-12-02 11:56 AEDT, to the #10 deploy,
  2026-12-03 ≈10:12 AEDT (≈22 hours).
- **What left the browser:** Clarity received all selected self-assessment
  answers (via session replay of the quiz DOM). GA4 received the first
  answer (form-interaction event). Meta received question and option ids
  but not which option was selected.
- **What the answers are:** self-described hair, eye and skin colouring and
  preferences between colour sets. No names, emails or photos were part of
  the quiz. Vendors hold their usual identifiers (cookies, IP-derived data)
  alongside.
- **Contained:** all three vendors suspended site-wide; quiz made
  structurally tracker-free (#10); verified on production.

### Minimal privacy-impact and incident-review checklist

1. [ ] **Record** the timeline, data types, vendors and containment above in
   an incident log (date, author, evidence links: PR #10, CI runs,
   production probe output). Do not copy visitor data into it.
2. [ ] **Applicability [Legal]:** does the Privacy Act 1988 apply (turnover,
   small-business exemption, the policy's own APP undertaking)? Do GDPR / UK
   GDPR apply (EU/UK visitors; Clarity's EEA consent mode)?
3. [ ] **Classification [Legal]:** is self-described skin colouring/undertone
   "sensitive information" (e.g. racial or ethnic origin) in this context? It
   was collected for colour matching, but the answer affects the assessment.
4. [ ] **Notifiable Data Breaches assessment [Legal]** (if the Act applies):
   was there unauthorised disclosure to a third party, and is serious harm
   *likely* to a reasonable person? Consider: data type, identifiability by
   each vendor, vendor contractual limits (processors vs controllers — Meta
   and Google as independent controllers for some uses), and remedial action
   taken. Complete within 30 days of awareness (by **2027-01-02**). Record the
   conclusion and reasoning whichever way it goes. **Do not assume a breach
   occurred, or that it did not.**
5. [ ] **GDPR Art. 33 [Legal]** if applicable: 72-hour clock from awareness
   (2026-12-03) has passed; document why notification was or was not
   required.
6. [ ] **Vendor deletion and retention [Owner decisions]** — see §4. Decide
   whether to request deletion of the window's data, and record what each
   vendor allows.
7. [ ] **Transparency [Owner/Legal]:** decide whether to publish a short
   notice (e.g. on the privacy page) even if not legally required.
8. [ ] **Prevention (done or in review):** tracker-free quiz (#10); consent
   gate and continuation safeguard (#11); CI tests that fail if any vendor
   request occurs pre-consent or on the quiz. Remaining: dashboard hardening
   (§4) before restoration.
9. [ ] **Sign-off:** owner approves the incident record and the restoration
   plan before `analyticsSuspended` is set to false.

## 4. Dashboard checklist (owner actions — not performed)

None of these have been changed or verified by this review. Check each
read-only first and record who changed what.

**Google Analytics 4 (property for `G-VH7XSDP7VY`)**

- [ ] Data stream → Enhanced measurement → **Form interactions: off** (it
  sent the first answer). Keep page views; review scrolls, outbound clicks,
  site search.
- [ ] Data stream → Redact data: enable **query-parameter redaction** for
  `from` (belt-and-braces for the hand-off marker), and email redaction.
- [ ] Data settings → Data retention: **2 months** (minimum) for event data
  unless there is a reason for longer.
- [ ] Data collection: **Google signals off**; ads personalisation off for
  all regions (the code also sends these, but the property setting governs).
- [ ] Product links: confirm no Google Ads / other links that would share
  data.
- [ ] Decide on a **Data deletion request** covering 2026-12-02 to
  2026-12-03 for the affected event/parameter **[Owner]**.

**Microsoft Clarity (project `yb7mjs8mzh`)**

- [ ] Settings → Masking: **Strict**.
- [ ] Settings → Consent / cookies: require consent (the site now sends
  `consentv2`); confirm behaviour for non-EEA visitors.
- [ ] Settings → IP blocking / URL exclusions: exclude
  `/tools/seasonal-color-analysis/quiz*` as a second safeguard.
- [ ] Confirm no recordings from the window are **favourited or labelled**
  (these are kept longer than the standard retention) — check counts only,
  do not watch recordings.
- [ ] Decide whether to delete the window's recordings or the project's data
  and let standard retention expire **[Owner]**; record Clarity's stated
  retention period (UNVERIFIED here).

**Meta Events Manager (pixel `930663906200948`)**

- [ ] Settings → **Automatic advanced matching: off**.
- [ ] Settings → **Track events automatically without code: off** (the code
  sets `autoConfig` false, but turn off the dashboard default too).
- [ ] Review custom conversions/events that might use URL rules on
  `/tools/seasonal-color-analysis` or `?from=assessment`; remove them.
- [ ] Decide on any data deletion request to Meta for the window **[Owner]**
  (Meta does not offer per-event deletion in Events Manager; record what is
  possible).

**Vercel / Convex**

- [ ] Vercel Web Analytics and Speed Insights: confirm off (not used).
- [ ] Convex: no change. Production counts unchanged at waitlist 187,
  contactMessages 26 (2026-12-04).

## 5. Release gate for restoring analytics

All of: #11 merged; policy wording approved and published; §4 complete;
incident checklist steps 2–6 decided; an approved PR setting
`analyticsSuspended = false`; a production browser check of every consent
state and of the quiz and hand-off with mock-free but answer-free probes.
