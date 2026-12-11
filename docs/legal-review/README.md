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
| Production Worker build | `fabbe52` (T13), deployed 2026-12-10 by run 48452952141 | `gh run list --workflow "Cloudflare production"`: no later production run |
| Staging Worker build | `82205e1` (run on 2026-12-11 00:33 UTC) | `gh run list` |
| Outstanding release | T14, T14.1 and T14.2 are merged and on staging, awaiting the owner's production approval. This review did not touch them | `gh run list`, release notes in `docs/IMPLEMENTATION-PLAN.md` |
| Legal text in production | Identical to `main`: both legal source files have the same Git blob in `fabbe52` and `82205e1` | `git rev-parse` (see `EXISTING-LEGAL-ISSUES.md` §1) |
| Production browser probe | 2026-12-11, Chromium desktop and mobile, 11 pages, no forms submitted: **0 cookies, 0 third-party requests, 0 tracker globals, no consent banner** | `/tmp` probe script, results in `TECHNICAL-PRIVACY-AUDIT.md` §2 |

## How to read it

Labels used throughout:

- **Verified (code)**: read in the source at `82205e1`.
- **Verified (production)**: observed on lookpalette.com on 2026-12-11
  without submitting anything.
- **Documented**: stated in a repository document or an earlier recorded
  check, not re-checked here.
- **Unverified**: cannot be established from the repository or a read-only
  check. Needs the owner, a dashboard or a provider.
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
| `OWNER-DECISIONS.md` | Decisions needed, split into "before publishing the current documents" and "before commercial launch" |
| `COMMERCIAL-LAUNCH-LEGAL-CHECKLIST.md` | What must be reviewed before shopping, affiliate links, the newsletter, analytics, advertising or a premium service |

The brief suggested separate cookie and assessment-disclaimer drafts. They are
sections of the Privacy Policy and Terms drafts instead, so the site keeps two
legal pages (plus a future affiliate disclosure) and each fact is stated once.

## What happens next

1. Independent review of this package (ChatGPT and Claude), then the owner.
2. Owner decisions in `OWNER-DECISIONS.md` Part A.
3. Optional professional legal review (recommended items are marked **[LEGAL]**).
4. Approved text returns to the coding agent for technical re-verification
   against the release then in production, and implementation as a separate,
   approved change. Publishing must not happen while any `[OWNER]`,
   `[LEGAL]` or `[CONFIRM]` placeholder remains.
