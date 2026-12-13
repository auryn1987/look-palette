# Changes since the original package, and publication blockers

Revision 8, 2026-12-13 (published). For reviewers: read this first,
then `README.md`.

## 1. Changes since the original review package

The original package (commit `d558074`, archive
`look-palette-legal-review-2026-12-11.zip`) contained the audit, the
issue register, the research and draft 1 of each document. Since then:

| Revision | Commit | Change |
|---|---|---|
| Rebase | `88a0d35`…`cf99b64` | Same content, rebased onto `main` `d6cd5fd` (T14 closeout). Production is `82205e1` (T14.2); its privacy behaviour is identical to `fabbe52` |
| 2 | `a4bbed3` | **Operator:** sole trader trading as **VIA VENTURES** (ABN 38 181 104 715), verified on ABN Lookup; not a company. Finding that **LOOK PALETTE** probably needs its own business-name registration. **No APP compliance claim** (A5). New `FUTURE-INCORPORATION-CHECKLIST.md` |
| 3 | `1f6b70f` | **Owner-confirmed settings:** Convex US East, no backups, GA4 2-month retention, Clarity/Meta retained, monitored mailbox, manual contact handling, MFA, nothing exported. **Cloudflare reconciliation:** Web Analytics site with auto-install exists but is not observed running; Disable RUM rule documented; invocation logs off; 7-day log retention; query strings not redacted; **Network Error Logging** found; conditional security cookies. New hardening proposal and retention procedure (proposals) |
| 4 | `8d6c598` | **All 15 owner decisions approved** (O1–O15). Privacy Policy **draft 4** and Terms **draft 3** remove resolved placeholders; approved retention, response, children, waitlist and governing-law policies incorporated; precise Cloudflare wording (configured vs observed; logs may contain technical details). Retention and deletion procedure updated (approved policy, not yet operating; O15 one-off action documented). New `T14.6-PROPOSED-SCOPE.md`. CSP absence recorded as a separate security item (F21). Decision register restructured |
| 5 | (folded into 6) | Independent-review corrections to the Privacy Policy: §2 no longer says personal information arrives only through the forms; §3.1 separates the main purpose (one announcement) from the secondary use (form source, campaign labels); §3.3 separates transient IP rate limiting from storage; §4.2 drops the browser-memory claim; §4.3 notes a shared guide reveals the palette; §5 drops the 30-minute cookie lifetime and states actual DNT/GPC behavior; §5.1 "may remain"; §7 Vercel's form-processing role; §8 qualified residual copies. Retention procedure refinements (spam deleted on identification, children promptly, private enquiry register, consent and suppression records) |
| 6 | implementation PR | Owner operational confirmations (Disable RUM rule, NEL disabled, O15 deletion done, action log and monthly review operating, LOOK PALETTE registered). Operator wording names both registered business names. **Implementation:** the legal pages render `content/legal/*.md` (canonical public text) with the T14 legal styling; the legacy Svelte sources and the appended Affiliate Disclosure are removed; footer label "Terms of Use" (URL unchanged); collection notices with policy links on the waitlist and contact forms; regression tests for retired clauses, placeholders and markers |
| 7 | release checkpoint | B-7 and B-8 re-checked on 2026-12-13 (below). LOOK PALETTE verified on ABN Lookup; NEL headers still present, so the Privacy Policy keeps its NEL sentence unchanged. No change to the public text |
| 8 | published | Merged as `062d728` (#31); production Worker `6f45aeff`, 2026-12-13. B-1, B-2 and B-6 closed. NEL still present in production; cause not established (T14.6 C7) |

## 2. Markers

The public texts (`content/legal/*.md`, identical to the
`*-FINAL-PROPOSED.md` files) contain **no markers, placeholders or reviewer
notes**; a unit test enforces it. The "Last updated" date is not in the
text: the page renders it from `src/lib/legal/documents.ts`
(`lastUpdated`), which must be set to the actual production publication
date before merge (pre-merge check B-2).

The drafts (`*-DRAFT.md`) keep their review markers and notes as history.
The Affiliate Disclosure draft keeps four `[[LAUNCH]]` markers and is not
published.

## 3. Publication blockers and pre-merge checks

| # | Item | Status |
|---|---|---|
| B-1 | Final text approval and merge approval by the owner | **Closed** (owner approved the final text and merge, 2026-12-13; production deploy approved separately) |
| B-2 | "Last updated" set to the actual production publication date (`lastUpdated` in `src/lib/legal/documents.ts`) | **Closed** (2026-12-13, matches the production publication date) |
| B-3 | Implementation: approved text, legacy sources and appended Affiliate Disclosure removed, collection notices, regression tests | **Done in the PR** |
| B-4 | Retention procedure operating, O15 deletion complete | **Closed** (owner-confirmed) |
| B-5 | V1: Disable RUM Configuration Rule | **Closed** (owner-confirmed; no beacon observed) |
| B-6 | V5: production re-probe and traceability re-check against the release | **Closed** (staging `adf1e050` and production `6f45aeff` probed on 2026-12-13; claims match) |
| B-7 | **Operator identification:** LOOK PALETTE appears on ABN Lookup for ABN 38 181 104 715 | **Closed** (verified 2026-12-13 09:58 UTC: business names LOOK PALETTE, from 11 Dec 2026, and VIA VENTURES; entity type Individual/Sole Trader). Sufficiency of "business names + ABN + sole trader + state" without the personal name remains a professional-review item (L4), not a publication blocker |
| B-8 | **NEL reconciliation:** the owner reports NEL disabled, but production still returns `nel`/`report-to` (`cf-nel`, `max_age` 604800, `success_fraction` 0) headers: 2026-12-11 02:41 UTC and again 2026-12-13 09:57 UTC (with cache-busting; home, privacy page, quiz, `favicon.ico`, a 404 and the www 308 redirect) | **Closed for publication**: the Privacy Policy keeps the accurate "currently asks some browsers to report … fails" sentence, so text and behaviour agree. **Owner action (not blocking):** re-check the Cloudflare zone's Network Error Logging setting; NEL removal and the later sentence deletion move to T14.6 (C7) |

## 4. Not blockers: optional improvements

- Professional legal review (O11): before commercial launch, or earlier if
  a material issue arises. Targets: L1 Privacy Act applicability; L4
  operator identification; L2–L3 Terms §11–§12. No material unresolved
  legal issue was identified that requires it before publishing these
  current-website documents; this is not a legal conclusion.
- T14.6 items: query-string redaction, sanitised error logs, docs, RUM
  auto-install off, backend hardening (enumeration, server secret,
  persistent rate limits, generic errors).
- O6 Vercel retirement (after the 20 December review); O7 historical-data
  investigation.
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
