# Owner decisions

First prepared 2026-12-11; revised the same day with the owner's
business-structure clarification, the official-register checks, and the
owner's provider-dashboard confirmations (revision 3).

This register separates **confirmed owner decisions**, **facts verified in
official public records**, **owner-confirmed dashboard facts**,
**remaining technical verification**,
**outstanding owner decisions** and **matters for professional legal
advice**. A proposal or suggested default here is **not** approved unless
it appears in §1. Nothing in this file approves publication of the legal
documents.

The repository is **public** (`auryn1987/look-palette`). For that reason
this package does not reproduce the sole trader's personal name, address
or personal contact details, even though the name is on the public ABN
register.

## 1. Confirmed owner decisions

| # | Decision | Confirmed | Effect on the drafts |
|---|---|---|---|
| A1 | **Operator structure.** Look Palette is operated by the owner as an **Australian sole trader**, trading under the registered business name **VIA VENTURES** (ABN 38 181 104 715). Look Palette is one of the owner's software and website brands. VIA VENTURES is **not** a company; VIA VENTURES Pty Ltd has **not** been incorporated, and incorporation is deferred until there is a commercial or operational reason, for example publishing a native app under an Apple Developer organisation account | 2026-12-11 | Operator block in the Privacy Policy and Terms drafts: "operated by the individual sole trader who holds the registered business name VIA VENTURES (ABN 38 181 104 715)". The individual's name is identified only where legally required (see L4) |
| A5 | **No unsupported blanket claim** of compliance with the Australian Privacy Principles. This does not remove any obligation that applies by law | 2026-12-11 | Privacy Policy §9 option (a) removed; the policy states practices and commitments, not APP compliance |
| — | Git recovery and the separate T14.5 worktree | 2026-12-11 | Process only |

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
business deals with the public. This is not certain; confirm with ASIC or
an adviser before relying on either answer. Nothing has been registered.**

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

## 4a. Remaining technical verification

| # | Item | How | Priority |
|---|---|---|---|
| V1 | The "Disable RUM" + "Disable Zaraz" Configuration Rule exists and covers all requests (documented; behaviour consistent; not readable with the available token) | Owner screenshot, or a token with ruleset read | Before publishing PP-5d |
| V2 | Bot Fight Mode / challenge settings | Owner, dashboard | Low (policy wording is conditional) |
| V3 | Whether Workers Logs events include the request URL when invocation logs are off | Inspect one staging error event | Low |
| V4 | Clarity favourited recordings from 2026-12-02/03 (favourites last 9 months); Meta dataset retention | Owner, read-only; do not open recordings | Low |
| V5 | Re-run the production browser probe (cookies, beacon, NEL headers) at publication | Agent | At publication |

## 5. Outstanding owner decisions (not approved)

| # | Decision | Suggested default or owner proposal (not approved) |
|---|---|---|
| O1 | **Look Palette business name**: register LOOK PALETTE under the sole-trader ABN, or trade only as VIA VENTURES (§3) | Decide after L5; before commercial launch at the latest |
| O2 (A3) | **Governing law**: Victoria? | Victoria, subject to L2 |
| O3 (A6) | **Retention periods** | **Owner proposals, pending approval:** spam deleted within 30 days; test submissions when testing is complete; genuine enquiries 12 months after resolution; waitlist at most 24 months from sign-up or 90 days after the launch announcement, whichever first, subject to legal and consent-record needs; related email follows the contact period |
| O4 (A7) | **Deletion procedure** | Manual procedure in `RETENTION-AND-DELETION-PROCEDURE.md` (proposal) |
| O5 (A8) | **Response times** | 30 days; acknowledge in 7 |
| O6 (A10) | **Vercel rollback site**: stop collection (host check), remove the Convex variable, or retire after 2026-12-20 | Host check now; retire after the window |
| O7 (A12) | **Historical analytics** | Keep accounts; let data age out; disclose past use (draft §5.1); no deletion (`TECHNICAL-PRIVACY-AUDIT.md` §12.5) |
| O8 (A13) | **Minimum age** | Not directed to under-13s; no gate |
| O9 (A14) | **Waitlist emails** | One announcement, at most one reminder |
| O10 (A17) | **Postal address** for marketing email | PO box or virtual mailbox |
| O11 (A18) | **Professional review** timing | Publish accurate current documents after review; advice before launch |
| O12 | **Personal name on the website** | Business name and ABN only, unless L4 says otherwise |
| O13 | **Cloudflare privacy hardening** (`CLOUDFLARE-PRIVACY-HARDENING-PROPOSAL.md`): query-string redaction, sanitised error logs, RUM site disabled at source, docs | Approve as a separate engineering task |
| O14 | **Network Error Logging**: keep (disclosed) or turn off | Keep and disclose, unless the owner prefers fewer Cloudflare reports |
| O15 | **Spam and test contact records already held** (25 spam, 1 test): apply the proposed procedure once approved | No deletion until O3/O4 are approved |

## 6. Matters for professional legal advice

| # | Question | Why |
|---|---|---|
| L1 | Does the Privacy Act 1988 apply (small business exemption, turnover, "trading in personal information", future advertising)? What obligations follow either way? | A5 removes the blanket claim, not the obligations (`REGULATORY-RESEARCH.md` A1) |
| L2 | Governing law and forum for US consumers (Terms §12) | O2 |
| L3 | Terms §11 limits on responsibility, and the absence of a liability cap and of an indemnity | `REGULATORY-RESEARCH.md` A4–A5 |
| L4 | Must the sole trader's **personal name** appear in the Privacy Policy, Terms or emails, or are the registered business name and ABN sufficient (Spam Act sender identification; APP 5-style identity; consumer law)? | O12; the draft uses business name + ABN |
| L5 | Does trading as "Look Palette" require registering it as a business name (§3)? | O1 |
| L6 | Retention of newsletter consent evidence versus deletion requests (Part B) | Before newsletter launch |

## 7. Part B — can wait until commercial launch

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
