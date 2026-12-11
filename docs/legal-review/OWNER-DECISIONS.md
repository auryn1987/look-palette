# Owner decisions

Prepared 2026-12-11. Only information needed for the documents is asked
for. Nothing private (home address, personal phone) will be published
without explicit approval, and none is needed for Part A.

## Part A — needed before the current-website documents can be approved

| # | Decision or fact | Why | Where it lands | Suggested default |
|---|---|---|---|---|
| A1 | **Legal operator**: who operates Look Palette (sole trader in your name, a company, a trust)? Exact name to publish | Policy §1, Terms §1; Spam Act sender identity | PP-1, TOU-1 | Publish the entity or business name with the ABN; a sole trader may publish "[Name] trading as Look Palette" |
| A2 | **ABN 38 181 104 715**: still correct and active, and for that operator? | Shown in the current Terms | PP-1, TOU-1 | Check on ABN Lookup (public register) |
| A3 | **Jurisdiction**: is Victoria still correct for governing law? | Terms §12 | TOU-12 | Victoria, subject to legal advice for US consumers |
| A4 | **Privacy contact**: keep `hey@lookpalette.com` as the privacy contact? Is it monitored, and does mail reach the inbox (ordinary mail landed in spam during T13)? | Every request route depends on it | PP-1, 9, 10, 15 | Yes; check the spam folder routinely |
| A5 | **APP statement**: (a) say you follow the APPs (and operate that way), or (b) make no APP claim. Turnover below $3m? Any arrangement that discloses personal information for a benefit? | `REGULATORY-RESEARCH.md` A1 | PP-9, PP-10 | (b) unless advice says otherwise; consider (a) for trust if you are willing to run an access/correction process (which the draft commits to anyway) |
| A6 | **Retention**: waitlist, contact messages, `hey@` mail (proposals in `TECHNICAL-PRIVACY-AUDIT.md` §9) | Must not publish periods that aren't practised | PP-8 | Waitlist: launch + 90 days, max 24 months; messages: 24 months |
| A7 | **Deletion procedure**: who deletes records on request, how (Convex dashboard), and how it is recorded | Policy promises deletion | PP-9 | Written manual procedure now; tooling later (separate approval) |
| A8 | **Request timeframe** (30 days?) and complaint acknowledgement (7 days?) | Policy commitments | PP-9, PP-10 | 30 / 7 days |
| A9 | **Convex production region** and **backups** (dashboard → deployment settings; backups) | Overseas disclosure statement | PP-7, PP-8 | — (fact to read) |
| A10 | **Vercel rollback**: retire `look-palette.vercel.app` after 2026-12-20, or keep and disclose? | It is a live second collection surface wired to production data | PP-7 row; TA F5 | Retire (disable the production deployment's domain or the forms) once the Cloudflare rollback window ends |
| A11 | **Account security**: is MFA on for Cloudflare, Convex, Google Workspace, GitHub, Vercel, Brevo? Who else has access? | "Access is limited" claim | PP-12 | Confirm MFA, then keep the sentence |
| A12 | **Historical analytics**: GA4, Clarity and Meta retention settings; keep, delete or disclose data collected before 2026-12-03? | Accuracy of "we do not use analytics" and transparency about past use | PP reviewer note 4 | Disclose past use in one sentence; consider deleting the old properties if not needed |
| A13 | **Children**: minimum age for the waitlist (none / 13 / 16)? | COPPA posture; Children's Online Privacy Code uncertainty | PP-11 | Not directed to under-13s; no age gate |
| A14 | **Waitlist use**: exactly what will be sent (one launch email? a follow-up?) and from which tool | Spam Act purpose of consent | PP-3.1, PP-8 | One announcement (+ at most one reminder), with unsubscribe |
| A15 | **Contact handling**: how messages are read and answered; any copies or exports outside Convex? | Accuracy of PP-3.2 | PP-3.2 | — |
| A16 | **Cloudflare zone settings**: Bot Fight Mode / challenges / security cookies on? Zone analytics retention? | Cookie statement "no cookies" | PP-5 | Keep cookie-setting features off, or add a line |
| A17 | **Postal address** for future marketing email (PO box acceptable) | CAN-SPAM; not needed for Part A documents | Launch email | PO box or virtual mailbox; never a home address without explicit choice |
| A18 | **Professional review**: obtain advice on the Terms §11–12 and the APP statement before publishing, or publish the drafts after AI + owner review and seek advice before commercial launch? | Proportionate spend | All | Publish accurate current documents after review; seek advice before commercial launch (affiliate, newsletter, analytics) |

## Part B — can wait until commercial launch

| # | Decision | Trigger |
|---|---|---|
| B1 | Affiliate programs and networks actually joined (Channel3, Impact, others); signed terms | Affiliate links |
| B2 | Whether "no extra cost to you" and "commissions don't affect recommendations" are true, and how ranking/curation works | Affiliate disclosure |
| B3 | What click data Look Palette records on outbound links (click ids, logs) | Privacy Policy update |
| B4 | Newsletter: retention of unsubscribed records and consent evidence; deletion vs suppression; Brevo data location and DPA; click/open tracking decision (`docs/NEWSLETTER.md` §8, gate 3) | Newsletter launch |
| B5 | Analytics: which tools, which settings (Clarity masking, GA4 retention, Google signals off), EU/UK visitor handling, GPC/Do Not Track response | Analytics restoration |
| B6 | Advertising pixel: whether to use it at all; CCPA/state "sharing" analysis as traffic grows | Advertising |
| B7 | Premium service: pricing, refunds, consumer guarantees, payment provider | Any paid feature |
| B8 | Whether to obtain professional review of the commercial documents (recommended) | Before launch |
| B9 | Editorial standards for shopping guides and capsules (reviews, testing claims, sponsored content) | Editorial shopping content |
| B10 | Impact.com: keep or remove the site-verification tag | Any affiliate decision |
