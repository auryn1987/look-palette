# Privacy review, proposed policy wording and incident closeout

Prepared 2026-12-04 for owner and legal review; corrected the same day.
**Internal documentation only. Nothing here is live, and the proposed policy
wording in §2 is not approved for publication.** The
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
- Consent management (#11) is merged (`bf819b5`, production
  `dpl_Hx6eNSv5NZpoBL6oqfRGzfNFAACF`) as an installed foundation. It is **not
  activated**: analytics remain suspended, which also hides the banner and the
  footer "Privacy choices" control. Analytics stay suspended until the owner
  approves restoring them.

## 1. Gaps between the current policy and the implementation

See also `docs/IMPLEMENTATION-PLAN.md`, "Legal documents: substantive review
before commercial launch" (2026-12-11): both the policy and the Terms still
describe direct sales, registration, orders and payment details, which do not
match the intended affiliate shopping model.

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

## 2. Proposed public wording (replaces clause 10; other clauses need the edits in §1)

**Not ready to publish.** Before publication: confirm a working privacy
contact address; confirm overseas processing locations for each provider;
fill in the actual retention settings once the §5 dashboard changes are made;
and publish only together with consent activation, because the text
describes a banner that is currently hidden. This section is deliberately
separate from the incident record in §3–§4.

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

## 3. Historical analytics exposure: incident record (established facts)

Facts from the 2026-12-03 investigation and PR #10. No visitor answers,
recordings or vendor-side data were opened for this record.

| | |
|---|---|
| Start | T5 production deploy, **2026-12-02 11:56 AEDT**: the quiz went live on pages that loaded GA4, Clarity and the Meta Pixel. |
| Discovery | **2026-12-03**, during pre-release privacy probing, using fixture answers only. The exact time the owner became aware should be recorded from the session/PR timeline **[Owner]**. |
| Containment | PR #10 (`865bb61`) deployed **2026-12-03 ≈10:12 AEDT**: all three vendors suspended site-wide; the quiz renders only in a document that never loaded a tracker. |
| Duration | ≈22 hours. |
| Clarity | Received the self-assessment answers selected during the window (session replay of the quiz page). |
| GA4 | Received the first answer selected (form-interaction event). |
| Meta | Received question and option identifiers present on the page, **not** which option was selected. |
| Data type | Self-described hair, eye and skin colouring and colour-set preferences. No names, emails or photos in the quiz. Vendors also hold their usual identifiers (cookies, IP-derived location, device data). |
| Visitors recorded | **Owner-reported, 2026-12-04:** analytics showed **four recorded visitors, all located in Australia**, during 2026-12-02 to 2026-12-03. This is an aggregate figure reported by the owner. It was not independently checked for this record, and no individual session was opened. |
| Not established | Who the four visitors were (for example, whether any were the owner or people testing the site). Whether any of them used the quiz, or how far they got. Which vendor report the figure came from, and whether it covers the exact exposure window (11:56 AEDT 2 Dec to ≈10:12 AEDT 3 Dec). The location comes from the vendor's IP-based estimate, which can be wrong (for example, with a VPN). **[Owner]** record the report's source and date range if they are available. |
| Owner assessment | **Owner, 2026-12-04:** the four visitors were most likely the owner testing the live site. The owner considers the exposure resolved and has decided to take no further incident action (no adviser, notification or vendor deletion). This is the owner's assessment and decision; the visitors' identities were not otherwise confirmed. |
| Containment evidence | Production probes on 2026-12-03 and 2026-12-04 (desktop and mobile; `dpl_DA6Hq…` and, after #11, `dpl_Hx6eN…`): zero third-party requests, zero cookies, zero tracker globals on the quiz, the hand-off and other pages, including with a stored "accept all" choice. CI fails if any vendor request occurs before consent or on the quiz. |

## 4. Owner decision record (subject to professional advice)

This record distinguishes what is **established** (§3) from what is
**unresolved**. It does not conclude that the exposure is, or is not, a
reportable breach under any law.

### 4.1 Time-sensitive legal questions — seek advice promptly

The owner-reported count in §3 (four visitors, all located in Australia) is
input for the adviser. It does **not** settle any question below. It does not
show that no EU or UK visitor was affected, because location is an IP-based
estimate and the figure was not independently checked. It does not show that
anyone's answers were or were not disclosed, because quiz usage is
unconfirmed. Nor does a small number decide whether notification is required.
Treat questions 1–6, including the GDPR deadline in question 3, as still open
until advice is received.

1. **Does the Privacy Act 1988 (Cth) apply?** Small-business exemption,
   turnover, and the effect of the policy's own promise to follow the APPs.
2. **Was there an "eligible data breach"?** Only relevant if the Act applies.
   Under the Notifiable Data Breaches scheme, an entity that suspects an
   eligible breach must take reasonable steps to **complete an assessment
   within 30 days** of becoming aware of grounds for suspicion. The 30 days
   is an **assessment timeframe, not a notification deadline**; if a breach is
   found to be eligible, notification is then required as soon as
   practicable. If awareness was 2026-12-03, the assessment period would end
   around **2027-01-02** — that date depends on the awareness date an adviser
   confirms and on the Act applying at all.
3. **Do the GDPR / UK GDPR apply** (EU/UK visitors, targeting, establishment)?
   If so, was this a **personal-data breach** (a disclosure to the vendors
   beyond what visitors were told and what was lawful), what is the risk to
   individuals, and is **Article 33** notification to a supervisory authority
   required? Article 33 runs **72 hours from when the controller becomes
   aware**. If awareness was ≈10:12 AEDT on 2026-12-03, that period ends
   ≈**10:12 AEDT on 2026-12-06** — it had **not** expired on 2026-12-04. The
   actual awareness point (when there was reasonable certainty that a breach
   occurred) is itself a legal question. **This is the most urgent item.**
4. **Classification:** is self-described skin colouring "sensitive
   information" (Privacy Act) or special-category data (GDPR) in this
   context?
5. **Vendor roles:** for each vendor, processor or independent controller?
   This affects both breach analysis and deletion options.
6. **Notification decision:** whether affected individuals and/or a regulator
   must (or should voluntarily) be told. Visitors cannot be identified
   directly by Look Palette, so any individual notice would likely be a
   public statement — **[Legal]** confirm.

### 4.2 Vendor deletion, retention and preservation

| Vendor | Targeted deletion supported? (vendor docs, 2026-12-04) | Retention | Note |
|---|---|---|---|
| GA4 | **Yes.** Data deletion requests by date range and selected events/parameters (Editor role). Data must be **more than 12 days old**; 7-day cancellable grace period; 7–63 days to process; irreversible. Deleted text becomes "(data deleted)"; event counts remain. | Event-level data per the retention setting (2 or 14 months standard); aggregated reports are not affected by retention. | Earliest request covering 2026-12-03 data: after ≈2026-12-15. |
| Clarity | **No.** Vendor FAQ: "You can't delete data without deleting the project." Specific recordings cannot be deleted. | Recordings ≈**30 days** from recording; favourited/sampled recordings and heatmaps kept longer (FAQ; verify). | Window recordings expire ≈2027-01-01 to 01-02 unless favourited. |
| Meta | **Not verified.** No documented per-event deletion was found in this review. | Not verified. | Received ids only, not selections. |

**Preservation:** deletion (GA4 request, Clarity project deletion) and
Clarity's automatic 30-day expiry both destroy evidence. If legal advice
requires preserving a record (e.g. for a regulator), decide **before**
requesting deletion and before ≈2027-01-01, and preserve the minimum needed:
aggregate counts and settings screenshots, not individual answers or
recordings. If no preservation is required, letting Clarity expire and
requesting the GA4 deletion is the least intrusive path.

### 4.3 Decisions required

| # | Decision | Owner | Depends on | By |
|---|---|---|---|---|
| D1 | Engage adviser on 4.1 (GDPR first) | Owner | — | before 2026-12-06 if GDPR may apply |
| D2 | Record the confirmed awareness date/time | Owner + adviser | — | with D1 |
| D3 | Preserve anything? What, minimally? | Owner | D1 | before any deletion; before ≈2027-01-01 |
| D4 | GA4 deletion request for 2026-12-02/03 parameters | Owner | D3 | from ≈2026-12-15 |
| D5 | Clarity: let recordings expire, or delete the project | Owner | D3 | before ≈2027-01-01 |
| D6 | Meta: confirm whether any deletion route exists | Owner | — | — |
| D7 | Notify regulator(s) / individuals / publish a notice | Owner | D1, D2 | per advice |
| D8 | Sign off the incident record | Owner | D1–D7 | before analytics are restored |

**Owner decision, 2026-12-04:** based on the §3 assessment, the owner closed
the incident with no further action on D1–D7. D8 is signed off by that
decision. The vendor data from the window will age out under each vendor's
normal retention (Clarity ≈30 days). Analytics stay suspended until §6 is
met.

## 5. Owner dashboard checklist (manual, not performed)

No setting below was viewed or changed in this review; "current state" is
**unverified** for every item. Check read-only first and record who changed
what and when. Do not change anything without approval.

| Vendor | Setting (where) | Target | Effect |
|---|---|---|---|
| GA4 | Admin → Data streams → web stream → Enhanced measurement → **Form interactions** | Off | Stops form-field events like the one that captured the first answer. |
| GA4 | Data stream → Events → **Redact data** → URL query parameters | On, parameter `from` (keep email redaction on) | Best-effort removal of `?from=assessment` from page_location/page_referrer. |
| GA4 | Admin → Data collection and modification → **Data retention** | 2 months (event and user data) | Shortest standard retention for explorations; aggregated reports unaffected. |
| GA4 | Admin → Data collection → **Google signals** | Off | No cross-device/ads-identifier data. |
| GA4 | Admin → Data collection → **Ads personalisation** (all regions) | Off | Matches the code's `allow_ad_personalization_signals: false`. |
| GA4 | Admin → Product links | None linked (or record which) | No sharing to Ads or other products. |
| Clarity | Settings → **Masking** | Strict | Masks all text by default. |
| Clarity | Settings → Setup / **Cookies / consent** | Require consent | Matches the site's `consentv2` calls. |
| Clarity | Recordings: favourites/labels from 2026-12-02/03 | Count only; none kept | Favourites outlive the 30-day expiry. Do not open recordings. |
| Clarity | Page exclusion | None needed in dashboard | Clarity documents exclusion only by not loading the tag; the site never loads it on the quiz. |
| Meta | Events Manager → pixel → Settings → **Automatic advanced matching** | Off | Stops hashed form-field values being sent. |
| Meta | Events Manager → pixel → Settings → **Track events automatically without code** | Off | Matches the code's `autoConfig` false. |
| Meta | Custom conversions / rules on quiz or `?from=assessment` URLs | None | No assessment-derived audiences. |

## 6. Release gate for restoring analytics

All of: #11 merged (done); policy wording approved and published; §5 complete;
the §4 decisions made; an approved PR setting
`analyticsSuspended = false`; a production browser check of every consent
state and of the quiz and hand-off with mock-free but answer-free probes.
