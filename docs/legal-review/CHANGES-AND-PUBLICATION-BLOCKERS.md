# Changes since the original package, and publication blockers

Revision 4, 2026-12-11. For independent reviewers: read this first, then
`README.md`.

## 1. Changes since the original review package

The original package (commit `d558074`, archive
`look-palette-legal-review-2026-12-11.zip`) contained the audit, the
issue register, the research and draft 1 of each document. Since then:

| Revision | Commit | Change |
|---|---|---|
| Rebase | `88a0d35`…`cf99b64` | Same content, rebased onto `main` `d6cd5fd` (T14 closeout). Production is `82205e1` (T14.2); its privacy behaviour is identical to `fabbe52` |
| 2 | `a4bbed3` | **Operator:** sole trader trading as **VIA VENTURES** (ABN 38 181 104 715), verified on ABN Lookup; not a company. Finding that **LOOK PALETTE** probably needs its own business-name registration. **No APP compliance claim** (A5). New `FUTURE-INCORPORATION-CHECKLIST.md` |
| 3 | `1f6b70f` | **Owner-confirmed settings:** Convex US East, no backups, GA4 2-month retention, Clarity/Meta retained, monitored mailbox, manual contact handling, MFA, nothing exported. **Cloudflare reconciliation:** Web Analytics site with auto-install exists but is not observed running; Disable RUM rule documented; invocation logs off; 7-day log retention; query strings not redacted; **Network Error Logging** found; conditional security cookies. New hardening proposal and retention procedure (proposals) |
| 4 | this commit | **All 15 owner decisions approved** (O1–O15). Privacy Policy **draft 4** and Terms **draft 3** remove resolved placeholders; approved retention, response, children, waitlist and governing-law policies incorporated; precise Cloudflare wording (configured vs observed; logs may contain technical details). Retention and deletion procedure updated (approved policy, not yet operating; O15 one-off action documented). New `T14.6-PROPOSED-SCOPE.md`. CSP absence recorded as a separate security item (F21). Decision register restructured |

## 2. Marker legend (remaining placeholders in the drafts)

| Label | Meaning |
|---|---|
| `[[OWNER ACTION]]` | The owner supplies a value or does something |
| `[[VERIFY]]` | Technical verification needed (none left inline; V5 applies to the whole policy) |
| `[[OPERATIONAL]]` | Text changes when an approved operational change is completed |
| `[[LEGAL]]` | Professional legal advice (none left inline; see reviewer notes) |
| `[[LAUNCH]]` | Future commercial launch decision |

| Document | Marker | Label | Resolution | Blocks publication? |
|---|---|---|---|---|
| Privacy Policy | "Last updated" date | OWNER ACTION | Insert at publication | Yes, trivially (B-2) |
| Privacy Policy §3.3 | NEL sentence | OPERATIONAL | Delete after NEL is disabled and verified (O14) | **No**: the sentence is accurate while NEL is on |
| Privacy Policy §7 | Vercel row | OPERATIONAL | Delete after retirement (O6) | **No**: accurate while Vercel is live |
| Terms of Use | "Last updated" date | OWNER ACTION | Insert at publication | Yes, trivially (B-2) |
| Affiliate Disclosure | 4 markers (networks, label wording, cost claim, selection method) | LAUNCH | Commercial launch | Not published now |

Resolved and removed since draft 3: operator personal-name placeholder
(O12; reviewer note 11), governing law (O2), retention periods (O3),
response times (O5), children (O8), overseas-disclosure wording, OAIC
sentence (A5; reviewer note 1), postal address (O10), MFA wording.

## 3. Definitive publication blockers (current-website documents)

These must all be complete before the Privacy Policy and Terms of Use
replace the current pages.

| # | Blocker | Type | Owner of the step |
|---|---|---|---|
| B-1 | Independent review completed; owner approves the final text for publication | Approval | Owner |
| B-2 | Insert the "Last updated" date in both documents | Owner action | Owner / implementation PR |
| B-3 | Implementation PR: replace the legacy legal sources with the approved text; remove the appended Affiliate Disclosure; add the one-line notice and policy link at the waitlist and contact forms; tests forbid the old phrases | Code change (separate approval) | Agent, after approval |
| B-4 | Retention procedure operating: first monthly review done, including the approved O15 deletion, with counts logged | Operational | Owner |
| B-5 | V1: verify the Disable RUM + Disable Zaraz Configuration Rule (the policy says Web Analytics is not active) | Technical verification | Owner (screenshot) or T14.6 |
| B-6 | V5: production re-probe and traceability re-check against the release being deployed (cookies, beacon, `/cdn-cgi/`, response headers) | Technical verification | Agent |

## 4. Not blockers: optional improvements

- Professional legal review (O11), recommended before commercial launch:
  L1 Privacy Act applicability; L4 personal name; L2–L3 Terms §11–§12.
  My preliminary view (not advice) is that the current drafts are
  publishable without them because they make no APP claim, identify the
  operator by registered business name and ABN, and preserve mandatory
  consumer rights. If a reviewer disagrees on L4, that becomes a blocker.
- T14.6 items: query-string redaction, sanitised error logs, docs, RUM
  auto-install off, backend hardening (enumeration, server secret,
  persistent rate limits, generic errors).
- O14 NEL disable; O6 Vercel retirement; O1 LOOK PALETTE registration;
  O7 historical-data investigation.
- V2 (Bot Fight Mode), V3 (URL in log metadata), V4 (Clarity favourites,
  Meta retention), V6/F21 (CSP).
- Code: color-picker object URL (F10); read UTMs only at submit (F11);
  "Upload" copy on the color picker.

## 5. Future commercial launch requirements (not blockers now)

See `COMMERCIAL-LAUNCH-LEGAL-CHECKLIST.md` Track 2: Channel3 shopping,
affiliate links and the Affiliate Disclosure (its `[[LAUNCH]]` markers),
LOOK PALETTE registered before trading under it commercially, a postal
address for marketing email (O10), newsletter retention and consent
design, analytics and advertising restoration, premium features,
incorporation and app-store accounts (`FUTURE-INCORPORATION-CHECKLIST.md`).
