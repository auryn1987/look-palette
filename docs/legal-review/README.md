# T14.5 Legal and privacy review package

**Status: internal review package, prepared 2026-12-11. Nothing in this
directory is published, approved or professionally reviewed.** The drafts
were written by an AI coding agent from a technical audit and preliminary
research. They are not legal advice and must not be described as
professionally reviewed. The public pages `/privacy-policy` and
`/terms-and-conditions` are unchanged.

This directory is documentation only. It is not served by the website
(`docs/` is not part of the build or `public/`).

## Baseline for every statement in this package

| | Value | How verified |
|---|---|---|
| Repository revision reviewed | `main` at `82205e1` (T14.2, PR #29) | `git` |
| Production Worker build | `82205e1` (T14.2), deployed 2026-12-11 00:46 UTC, during this audit. Before that, `fabbe52` (T13). No privacy-relevant difference between the two (diff and re-probe) | `gh run list --workflow "Cloudflare production"` |
| Staging Worker build | `82205e1` (run on 2026-12-11 00:33 UTC) | `gh run list` |
| T14 release | Merged, deployed to production by the owner on 2026-12-11 and closed (#30, `d6cd5fd`). This review did not touch it | `gh run list`; `docs/IMPLEMENTATION-PLAN.md` |
| Legal text in production | Identical to `main`: both legal source files have the same Git blob in `fabbe52` and `82205e1` | `git rev-parse` (see `EXISTING-LEGAL-ISSUES.md` §1) |
| Production browser probe | 2026-12-11, Chromium desktop and mobile, 11 pages, no forms submitted: **0 cookies, 0 third-party requests, 0 tracker globals, no consent banner**. Repeated on `82205e1` (9 pages): identical | `/tmp` probe script, results in `TECHNICAL-PRIVACY-AUDIT.md` §2 |
| Operator | Australian sole trader trading as **VIA VENTURES** (registered business name), ABN 38 181 104 715; not a company | Owner (2026-12-11) and ABN Lookup (`OWNER-DECISIONS.md` §2) |

## How to read it

Labels used throughout:

- **Verified (code)**: read in the source at `82205e1`.
- **Verified (production)**: observed on lookpalette.com on 2026-12-11
  without submitting anything.
- **Documented**: stated in a repository document or an earlier recorded
  check, not re-checked here.
- **Unverified**: cannot be established from the repository or a read-only
  check. Needs the owner, a dashboard or a provider.
- **Owner-confirmed**: reported by the owner from a provider dashboard
  (2026-12-11), not independently checked.
- **Agent-verified (separate)**: checked through Cloudflare by a separate
  coding agent (2026-12-11) and reported by the owner.
- **[OWNER]**: a business decision. **[LEGAL]**: a question for a qualified
  adviser.

## Files

| File | Contents |
|---|---|
| `TECHNICAL-PRIVACY-AUDIT.md` | Phase A. Architecture, production status of each feature, the data inventory (§4.1 of the brief), contact and waitlist, assessment, colour picker, newsletter, providers, retention, security, and the privacy risks found |
| `COOKIE-AND-STORAGE-INVENTORY.md` | Every cookie and browser-storage item, by environment |
| `EXISTING-LEGAL-ISSUES.md` | Phase B. Issue register for the current Privacy Policy, Terms and Affiliate Disclosure, with Git references to the originals |
| `REGULATORY-RESEARCH.md` | Phase C. Preliminary research (Australia, United States, international), with official sources and dates accessed |
| `PRIVACY-POLICY-DRAFT.md` | Phase D. Replacement Privacy Policy, including the cookies and tracking section (brief items 7.1 and 7.4) |
| `TERMS-OF-USE-DRAFT.md` | Phase D. Replacement Website Terms of Use, including the assessment disclaimer (brief items 7.2 and 7.5) |
| `AFFILIATE-DISCLOSURE-DRAFT.md` | Phase D. Future affiliate disclosure and placement rules (brief item 7.3). **Not for publication until affiliate links exist** |
| `LEGAL-CLAIM-TRACEABILITY.md` | Every material factual claim in the drafts, with its evidence and status |
| `OWNER-DECISIONS.md` | Confirmed decisions, facts verified in public records (ABN, business names), dashboard checks, open decisions, questions for legal advice, and launch-time decisions. Includes the finding on whether "Look Palette" needs its own business name |
| `CLOUDFLARE-PRIVACY-HARDENING-PROPOSAL.md` | Proposed Cloudflare logging and RUM hardening, for a separate approved task (not implemented) |
| `RETENTION-AND-DELETION-PROCEDURE.md` | Proposed manual retention and deletion procedure; periods pending owner approval |
| `FUTURE-INCORPORATION-CHECKLIST.md` | Planning list for a possible future VIA VENTURES Pty Ltd (not an instruction to incorporate) |
| `COMMERCIAL-LAUNCH-LEGAL-CHECKLIST.md` | What must be reviewed before shopping, affiliate links, the newsletter, analytics, advertising or a premium service |

The brief's suggested `DATA-INVENTORY.md` is `TECHNICAL-PRIVACY-AUDIT.md` §3.
The brief suggested separate cookie and assessment-disclaimer drafts. They are
sections of the Privacy Policy and Terms drafts instead, so the site keeps two
legal pages (plus a future affiliate disclosure) and each fact is stated once.

## What happens next

1. Independent review of this package (ChatGPT and Claude), then the owner.
2. Dashboard checks and open decisions in `OWNER-DECISIONS.md` §4–§5.
3. Optional professional legal review (recommended items are marked **[LEGAL]**).
4. Approved text returns to the coding agent for technical re-verification
   against the release then in production, and implementation as a separate,
   approved change. Publishing must not happen while any `[OWNER]`,
   `[LEGAL]` or `[CONFIRM]` placeholder remains.
