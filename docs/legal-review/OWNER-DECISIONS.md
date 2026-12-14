# Owner decisions

First prepared 2026-12-11; revision 6 the same day (owner operational confirmations; implementation PR). Revision 4: **all 15 owner policy
decisions (O1–O15) are approved**, together with the earlier A1 (operator
structure) and A5 (no blanket APP claim). Approval of a policy is not
approval to publish the documents or to implement a change; publication
and implementation each need separate approval.

This register separates **approved business policies**, **facts verified
in official public records**, **owner-confirmed dashboard facts**,
**implemented and verified practices**, **approved changes awaiting
implementation**, **outstanding technical verification**,
**matters for professional legal advice** and **future commercial launch
requirements**. Nothing in this file approves publication of the legal
documents.

The repository is **public** (`auryn1987/look-palette`). For that reason
this package does not reproduce the sole trader's personal name, address
or personal contact details, even though the name is on the public ABN
register.

## 1. Approved business policies

| # | Decision (approved 2026-12-11) | Effect | Implementation status |
|---|---|---|---|
| A1 | **Operator:** Australian sole trader trading under the registered business name **VIA VENTURES** (ABN 38 181 104 715). Not a company; VIA VENTURES Pty Ltd not incorporated (deferred) | Operator block in both drafts | Reflected in drafts |
| A5 | **No unsupported blanket APP compliance claim**; applicable obligations unaffected | Privacy Policy states practices, not APP compliance | Reflected in drafts |
| O1 | **Business name:** register LOOK PALETTE under the existing sole-trader ABN, subject to availability and requirements. Direction only; no registration or expenditure authorised in T14.5 | Drafts do **not** call LOOK PALETTE a registered name | **Done (owner-confirmed 2026-12-11)**; not yet shown on ABN Lookup at 02:40 UTC the same day (pre-merge check B-7) |
| O2 | **Governing law:** Victoria, Australia, preserving mandatory consumer protections | Terms §12 | Reflected in drafts |
| O3 | **Retention periods:** spam deleted within 30 days of identification; tests deleted when testing is complete; genuine enquiries 12 months after resolution; waitlist at most 24 months from sign-up or 90 days after the launch announcement, whichever first; related email follows the contact period; newsletter needs a separate policy before activation; exceptions for legal obligations and necessary consent records | Privacy Policy §8; procedure §1 | **Operating (owner-confirmed)** |
| O4 | **Deletion:** verified privacy requests handled manually | Procedure §3–§4 | Documented; not yet exercised |
| O5 | **Response time:** aim to respond within 30 days, subject to applicable legal deadlines | Privacy Policy §9–§10 | Reflected |
| O6 | **Vercel:** retire after the scheduled 20 December 2026 review if Cloudflare production and staging remain stable | Privacy Policy §7 Vercel row stays until retired | **Awaiting the review** |
| O7 | **Historical analytics:** retain account configurations; investigate unnecessary historical data; **no deletion authorised** | Privacy Policy §5.1; procedure §7 | Reflected; investigation pending |
| O8 | **Children:** general-audience website, not directed at children under 13 | Privacy Policy §11; procedure §6 | Reflected |
| O9 | **Waitlist:** one shopping launch announcement; no automatic newsletter enrolment | Privacy Policy §3.1 | Reflected |
| O10 | **Postal address:** avoid publishing the residential address where legally permissible | No address in the drafts; a PO box or similar is needed before any marketing email (CAN-SPAM) | Reflected; launch-time action |
| O11 | **Legal review:** AI-assisted drafting now; targeted professional review before commercial launch, or earlier where needed | Professional review is not a blocker for publishing the current-website documents | Reflected |
| O12 | **Personal name:** disclose the legal operator's identity wherever legally required, without unnecessary prominent display | Drafts give business name, sole-trader status, state and ABN; personal name added only if L4 advice says it is required | Reflected; L4 open (non-blocking, see `CHANGES-AND-PUBLICATION-BLOCKERS.md`) |
| O13 | **Cloudflare privacy hardening** under T14.6: query-string redaction; sanitise application and Convex error messages; keep necessary error logging; update runbook and docs; keep invocation logging off; keep infrastructure metrics and security protections | `T14.6-PROPOSED-SCOPE.md` | **Approved, awaiting T14.6** |
| O14 | **Disable Network Error Logging (NEL)**, preserving infrastructure metrics, DDoS protection, managed rules and Browser Integrity Check; verify headers afterwards; account for cached NEL policies; update the policy only after verification | Privacy Policy keeps the NEL sentence until verified | **Done (owner-confirmed 2026-12-14)**; headers verified absent in production 2026-12-14 (T14.6 C7); the 2026-12-11 change had not taken effect |
| O15 | **Delete the 26 existing contact records** (25 confirmed spam + 1 completed owner test) manually, after pre-checks; waitlist and other tables untouched; counts only recorded | Procedure §9 | **Done (owner-confirmed)**: 26 deleted; waitlist untouched |

## 2. Facts verified in official public records

Checked 2026-12-11 on ABN Lookup (Australian Business Register), "record
extracted 11 Dec 2026":

| Fact | Result | Source |
|---|---|---|
| ABN 38 181 104 715 status | **Active** from 1 September 2017; record last updated 27 November 2026 | https://abr.business.gov.au/ABN/View?abn=38181104715 |
| Entity type | **Individual/Sole Trader**. The entity name is an individual's name and matches the owner (name not reproduced here) | same |
| Registered business name(s) on the ABN | **VIA VENTURES**, from 13 December 2024. No other business names; no trading names | same |
| GST | Not currently registered for GST | same |
| Main business location | Victoria (state only) | same |
| "VIA VENTURES" elsewhere | The only exact "VIA VENTURES" entry is this business name on this ABN; no company of that name appears | https://abr.business.gov.au/Search/ResultsActive?SearchText=via%20ventures |
| "LOOK PALETTE" | **Not registered** to anyone as a business name, trading name or entity name (no exact or near-exact match) | https://abr.business.gov.au/Search/ResultsActive?SearchText=look%20palette |

Limits: ABN Lookup shows business names linked to ABNs. Whether a new
name is *available* is decided by ASIC's own availability check when an
application is made (not done; no application made).

## 3. Does Look Palette need its own registered business name? (finding for review)

**Finding: probably yes, if "Look Palette" is the name under which the
business deals with the public. Owner decision O1 (approved): register
LOOK PALETTE under the sole-trader ABN, subject to availability. Not yet
registered; nothing has been paid or lodged.**

- **The rule.** Business Names Registration Act 2011 s 18: carrying on a
  business in Australia under a name that is not registered to the entity
  is an offence, unless an exemption applies. The exemptions in s 18(2)
  (ASIC RG 235.28) cover an individual trading under their **own name**, a
  company under its own name, and a partnership under all partners' names,
  plus categories set by regulation.
- **A business name covers only that name.** Registering VIA VENTURES
  does not, by itself, register other names the sole trader trades under.
  ASIC allows one entity to hold several business names (RG 235.16 note).
- **No express brand exemption.** RG 235 (ASIC, August 2013) does not
  address brand, product or website names. The test is whether the
  activities amount to carrying on a business (RG 235.31–235.33), and
  whether the name is used in relation to that business (s 3 defines
  "business name" as a name used in relation to one or more businesses).
- **How Look Palette is presented today.** The website speaks as "Look
  Palette" and "we", collects sign-ups and messages under that name, and
  plans affiliate income and email under that name. That is more like a
  trading name than a product label.
- **Two compliant-looking approaches** (owner decision O1, legal check L5):
  1. **Register LOOK PALETTE** as a second business name on the existing
     sole-trader ABN (an ASIC fee applies, for 1 or 3 years; not paid).
     It can later be transferred to the company (see
     `FUTURE-INCORPORATION-CHECKLIST.md`). This is the lower-risk option
     before commercial launch.
  2. **Trade only as VIA VENTURES**, presenting Look Palette strictly as a
     website or product of VIA VENTURES in all business dealings (emails,
     affiliate agreements, invoices, app-store seller). Whether that keeps
     "Look Palette" outside s 18 is the uncertain part.
- **Related obligations if a name is registered:** the registered business
  name must be shown in written communications and at places open to the
  public (Act ss 19–20). Registering a business name is not trade-mark
  protection (IP Australia is separate).

Sources (accessed 2026-12-11): ASIC RG 235, *Registering your business
name* (August 2013), https://download.asic.gov.au/media/1247075/rg235.pdf
(read); ASIC, *Register a business name*,
https://www.asic.gov.au/for-business-and-companies/business-names/register-a-business-name
(search extract); Business Names Registration Act 2011,
https://www.legislation.gov.au/C2011A00126/latest/text (definitions read
from the 2011 as-made text; s 18(2) wording taken from RG 235.28 and a
summary, not the current compilation).

## 4. Owner-confirmed facts (provider dashboards, 2026-12-11)

Reported by the owner; not independently checked unless stated.

| # | Fact | Status | Feeds |
|---|---|---|---|
| D1 | Convex production region **US East**; **no backups configured** | Resolved (owner-confirmed) | PP-7, PP-8 |
| D2 | **MFA** on Cloudflare, Convex, Google Workspace, GitHub, Vercel and Brevo admin accounts | Resolved (owner-confirmed); not to be listed in public documents | PP-12 |
| D3 | GA4 data retention **2 months**; Clarity project and Meta dataset **retained** | Partly resolved: Clarity and Meta retention not verified | PP-5.1 |
| D4 | Cloudflare: security cookies "disabled"; Worker invocation logging "enabled"; Web Analytics / RUM "enabled" | **Corrected** by a separate agent check: invocation logs **disabled**; Bot Fight Mode **unverifiable** (permission error); RUM site **exists with auto-install** but is **not operating** (`TECHNICAL-PRIVACY-AUDIT.md` §12) | PP-3.3, PP-5 |
| D5 | `hey@lookpalette.com` receives mail and is **monitored** | Resolved | PP-1, 9, 10 |
| D6 | Google Workspace mail: **manual deletion** (no automatic retention) | Resolved | PP-8 |
| D7 | Contact messages reviewed **manually in Convex**; replies from Google Workspace; 26 records = 25 spam + 1 owner test; no genuine enquiries | Resolved | PP-3.2 |
| D8 | **No waitlist or contact records exported** | Resolved | PP-8, deletion procedure |

## 5. Implemented and verified practices

Practices that exist today and are verified (code, production probes, or
owner-confirmed configuration):

| Practice | Evidence |
|---|---|
| Assessment answers scored in the browser; optional local saving only | Code; production probes |
| Color-picker images processed on the device | Code |
| No analytics or advertising scripts in production (GA4, Clarity, Meta suspended) | Code (`analyticsSuspended`); production HTML and browser probes |
| Cloudflare Web Analytics configured (site with auto-install) but **not observed running** | Separate agent check; HTML and browser probes |
| Worker invocation logs off; application error logs on (about 7 days) | Repo config; separate agent check; Cloudflare docs |
| Contact messages handled manually; replies via Google Workspace | Owner-confirmed |
| `hey@lookpalette.com` monitored | Owner-confirmed |
| MFA on administrative accounts | Owner-confirmed (not for public documents) |
| Convex data in the United States; no Convex backups | Owner-confirmed |
| No waitlist or contact data exported | Owner-confirmed |

No retention or deletion practice is implemented yet (§6).

## 6. Approved changes awaiting implementation

| # | Change | Where it happens | Blocks publication? |
|---|---|---|---|
| I1 | First monthly privacy review, including the O15 deletion (procedure §2, §9) | Owner, Convex dashboard | **Done (owner-confirmed)** |
| I2 | One-line notice and policy link at the waitlist and contact forms | Implementation PR (T14.5) | In the PR |
| I3 | Replace the legacy legal page sources with the approved text | Implementation PR (T14.5) | In the PR |
| I4 | O14: disable NEL; verify headers | Owner disabled NEL again on 2026-12-14 (owner-confirmed); production headers verified absent the same day (T14.6 C7); Privacy Policy wording updated in T14.6 PR A (option B) | No |
| I5 | O13/T14.6: query-string redaction, sanitised error logs, docs | T14.6 engineering task | No (policy wording is accurate now) |
| I6 | T14.6: verify the Disable RUM rule; disable RUM auto-install as a secondary safeguard | **Done**: rule still enabled and Web Analytics automatic installation disabled (owner-confirmed 2026-12-14); no beacon or RUM requests observed (T14.6 C5, C6) | No |
| I7 | O6: retire Vercel after the 20 December review | Owner | No (row stays until then) |
| I8 | O1: register LOOK PALETTE | **Done**: on ABN Lookup from 11 Dec 2026 (verified 2026-12-13) | Closed (B-7) |
| I9 | O7: read-only investigation of historical analytics data | Owner | No |

## 7. Outstanding technical verification

| # | Item | How | Blocks publication? |
|---|---|---|---|
| V1 | The "Disable RUM" + "Disable Zaraz" Configuration Rule exists and covers all requests | **Owner-confirmed (2026-12-11)**; consistent with no beacon observed | Closed (B-5) |
| V2 | Bot Fight Mode / challenge settings | Owner, dashboard | No (conditional wording) |
| V3 | Whether Workers Logs events carry the request URL when invocation logs are off | One staging error event | No (wording allows it) |
| V4 | Clarity favourites from 2026-12-02/03; Meta dataset retention | Owner, read-only | No |
| V5 | Production re-probe immediately before publication (cookies, beacon, `/cdn-cgi`, response headers including NEL) | Agent | **Yes** (B-6) |
| V6 | No production Content-Security-Policy header: security review item, **not** introduced in T14.5 | T14.6 or later | No |

## 8. Matters for professional legal advice

| # | Question | Why |
|---|---|---|
| L1 | Does the Privacy Act 1988 apply (small business exemption, turnover, "trading in personal information", future advertising)? What obligations follow either way? | A5 removes the blanket claim, not the obligations (`REGULATORY-RESEARCH.md` A1) |
| L2 | Governing law and forum for US consumers (Terms §12) | O2 |
| L3 | Terms §11 limits on responsibility, and the absence of a liability cap and of an indemnity | `REGULATORY-RESEARCH.md` A4–A5 |
| L4 | (O12 approved; advice decides the detail) Must the sole trader's **personal name** appear in the Privacy Policy, Terms or emails, or are the registered business name and ABN sufficient (Spam Act sender identification; APP 5-style identity; consumer law)? | O12; the draft uses business name + ABN |
| L5 | Business-name requirement (§3) | Largely superseded by O1 (register LOOK PALETTE); advice only if registration is not pursued |
| L6 | Retention of newsletter consent evidence versus deletion requests (Part B) | Before newsletter launch |

None of L1–L6 blocks publication of the current-website documents (O11); each is recommended before commercial launch. L1 and L4 are the highest priority.

## 9. Future commercial launch requirements

| # | Decision | Trigger |
|---|---|---|
| B1 | Affiliate programs and networks actually joined (Channel3, Impact, others), and **in whose name** the accounts are held (sole trader / VIA VENTURES now, company later) | Affiliate links |
| B2 | Whether "no extra cost to you" and "commissions don't affect recommendations" are true, and how ranking and curation work | Affiliate disclosure |
| B3 | What click data Look Palette records on outbound links | Privacy Policy update |
| B4 | Newsletter: retention of unsubscribed records and consent evidence; deletion versus suppression; Brevo data location and DPA; click and open tracking (`docs/NEWSLETTER.md` §8, gate 3) | Newsletter launch |
| B5 | Analytics: tools, settings, EU/UK visitors, GPC/Do Not Track | Analytics restoration |
| B6 | Advertising pixel: use at all; CCPA/state "sharing" thresholds | Advertising |
| B7 | Premium service: pricing, refunds, consumer guarantees, payment provider | Any paid feature |
| B8 | Professional review of the commercial documents | Before launch |
| B9 | Editorial standards for shopping guides and capsules | Editorial shopping content |
| B10 | Impact.com site-verification tag: keep or remove | Any affiliate decision |
| B11 | **Incorporation** of VIA VENTURES Pty Ltd and the transfer of Look Palette to it (`FUTURE-INCORPORATION-CHECKLIST.md`) | A native app under an organisation developer account, or another commercial reason |
