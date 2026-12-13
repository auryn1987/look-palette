# Existing legal documents: issue register (Phase B)

Prepared 2026-12-11. Covers every clause of the published Privacy Policy,
Terms & Conditions and the Affiliate Disclosure appended to the Terms.
Evidence references point to `TECHNICAL-PRIVACY-AUDIT.md` (TA) and
`COOKIE-AND-STORAGE-INVENTORY.md` (CSI).

## 1. Where the current documents live (historical reference)

The published text is not stored in `src/`. Both pages are rendered by
`src/components/static-legacy-page.tsx` from the old SvelteKit sources via
`src/lib/legacy-content.ts`:

| Document | Source file | Git blob (same in `fabbe52` and `82205e1`, both production releases on 2026-12-11) | Last text change |
|---|---|---|---|
| Privacy Policy | `look-palette-main/src/routes/privacy-policy/+page.svelte` | `7aef95defa7a73d6a6046ff93cf17a5dca583dcf` | `6f4a3ff` (#16, contact address) |
| Terms & Conditions (incl. Affiliate Disclosure) | `look-palette-main/src/routes/terms-and-conditions/+page.svelte` | `2505555df280510c92eb623de3a3c6472572c782` | `6f4a3ff` (#16) |

To view the exact historical text later:
`git show 82205e1:look-palette-main/src/routes/privacy-policy/+page.svelte`.
T14.2 (on staging, not yet in production) changes only the page layout;
the text is identical ignoring whitespace (release notes, 2026-12-11).

Neither document has an effective or "last updated" date. Neither names a
legal entity beyond "LOOK PALETTE" and, in the Terms, ABN 38 181 104 715.

## 2. Privacy Policy

| ID | Clause | Issue | Evidence | Treatment |
|---|---|---|---|---|
| P1 | 1(a) "We adhere to the Australian Privacy Principles" | Unsupported / legal position. Whether the Privacy Act applies (small business exemption) is unconfirmed; the statement is a binding promise either way, and nothing in operations (retention, access procedure) currently implements it | TA §9, F14; `REGULATORY-RESEARCH.md` A1 | **Refer for legal review**; rewrite per the owner's choice (draft offers two options) |
| P2 | 1(a) "our customers" | Obsolete business model: there are no customers in a purchase sense | TA §1 | Rewrite ("visitors") |
| P3 | 1(b) definition of personal information | Acceptable but narrower than the statutory definition ("reasonably identifiable") | Privacy Act s 6 | Rewrite in plain language |
| P4 | 2(a) "receive and store the personal information you enter onto our website" | Vague; should list what is actually collected | TA §3 | Rewrite |
| P5 | 2(b) name, **phone number, address**, "process your **product or service order**" | Unnecessarily broad and obsolete: no phone, postal address or orders are collected | TA §3.1–3.2 | Remove |
| P6 | 2(b) "provide **financial or credit card information**", surveys, promotions, "personal or business affairs" | Inaccurate: no payment or survey collection exists | TA §1 | Remove |
| P7 | 2(c) "any other information you provide while interacting with us" | Catch-all; acceptable only alongside a specific list | — | Rewrite (contact messages, emails) |
| P8 | 3(a) collection "in person", "from third parties" | Unsupported: no in-person or third-party sources exist | TA §3 | Remove; say we do not buy or receive lists |
| P9 | 4(a) "make you aware of new and additional products, services and opportunities" | Broader than the waitlist's stated purpose (one launch notice). Suggests marketing consent that was never asked for | TA §4 item 8–9 | Rewrite: waitlist used only for shopping-launch news |
| P10 | 4(b) contact "by telephone, email, SMS or mail" | Inaccurate: only email addresses are held | TA §3 | Remove phone/SMS/mail |
| P11 | 5(a) disclosure to "employees, officers, insurers … subcontractors"; "only … when it is required for the delivery of our services" | Generic; no providers named. The "only when required" promise would be false if analytics/advertising returned | TA §7 | Rewrite with named providers |
| P12 | 5(c) "protect the copyright … of LOOK PALETTE, https://lookpalette.com" | Template wording; acceptable concept | — | Rewrite briefly |
| P13 | 5(d) countries "may include, but are not limited to WORLDWIDE" | Unresolved template placeholder; APP 8 / APP 1.4(g) expect likely countries where practicable | `docs/PRIVACY-REVIEW.md` §1 | Rewrite with countries once confirmed (Convex region is unverified, TA F9) |
| P14 | 5(e) business transfer | Acceptable concept; keep, in plain language | — | Retain (rewritten) |
| P15 | 5(f) "By providing us with personal information, you consent to the terms of this Privacy Policy" | Deemed consent through a policy is weak and can be unfair; consent should be specific (Spam Act consent is separate) | — | Remove; **legal review** if any consent model is relied on |
| P16 | 6(a) "suitable physical, electronic and managerial procedures" | Unsupported generic assurance (no documented procedures, MFA unverified) | TA §10 | Rewrite with specific, true measures |
| P17 | 6(b) "transmission … carried out at your own risk" | Shifts responsibility in a way that may be unfair to consumers; the useful part is "no system is perfectly secure" | — | Rewrite |
| P18 | 7(a) "A small administrative fee may be payable" | Inconsistent with APP 12 (no charge to make a request; any charge for giving access must not be excessive). No access procedure exists | `docs/PRIVACY-REVIEW.md` §1 | Remove fee; describe request process and timeframe **[LEGAL]** |
| P19 | 7(a) correction "inaccurate, out of date, incomplete, irrelevant or misleading" | Fine in substance (APP 13 language) | — | Retain (plain language), add deletion requests |
| P20 | 8(a) complaints via "Contact Us"; "respond shortly" | No timeframe; no external escalation (OAIC) | — | Rewrite: 30-day target **[OWNER]**, OAIC if applicable |
| P21 | 9(a) changes "effective immediately … in our sole discretion" | No effective date on the page; no notice for material changes | CalOPPA requires an effective date (`REGULATORY-RESEARCH.md` U4) | Rewrite with "Last updated" and notice for material changes |
| P22 | 10(a) "may collect certain information such as browser type … used in an aggregated manner" | Inaccurate for the past (Clarity recorded individual sessions) and the present (no analytics at all); hosting-level request data is not described | TA §3.4, §3.10 | Rewrite: describe hosting request data; analytics currently off |
| P23 | 10(b) cookies "to serve relevant ads … Google Adwords" | Inaccurate and outdated: no cookies are set; Google Ads not used; the actual (suspended) vendors are GA4, Clarity and Meta | CSI §1, §3 | Rewrite; describe local storage instead |
| P24 | 10(b) "reject cookies by changing your browser settings" | Not the control the site would offer (consent manager) and irrelevant today | CSI §3 | Remove / replace |
| P25 | 10(c) third-party sites | Acceptable concept | — | Retain (rewritten), add social links |
| P26 | 10(d) assessment: "does not send your answers to LOOK PALETTE's servers" | Accurate, but narrower than reality (answers are sent nowhere) | TA §5 | Rewrite (stronger and precise) |
| P27 | 10(d) "the analytics and advertising tools … may record general information about how you use our pages, including the assessment page" | **Inaccurate since 2026-12-03**: the assessment never loads them and analytics are suspended | TA §2, §5 | Remove |
| P28 | Whole policy | Missing: operator identity; what the waitlist is for; contact-form handling; colour picker; local and session storage; named providers and countries; retention; deletion requests; marketing opt-out; children; effective date; US-specific disclosures (CalOPPA, Do Not Track); "we do not sell personal information" | TA, `REGULATORY-RESEARCH.md` | Add (see draft) |
| P29 | Whole policy | Terminology: "LOOK PALETTE" in capitals as an entity name, British/Australian spellings ("practises", "analyses website traffic") | — | Rewrite in American English, "Look Palette" |

## 3. Terms & Conditions

| ID | Clause | Issue | Evidence | Treatment |
|---|---|---|---|---|
| T1 | 1(a) the Website lets you "browse and purchase various products … listed for sale"; "Purchase Services" | **Obsolete business model.** Nothing is sold; future purchases happen on retailers' sites | TA §1–2 | Remove; describe the free site |
| T2 | 1(b) "operated by LOOK PALETTE (ABN 38 181 104 715)" | **Inaccurate operator identity.** The ABN is correct and active, but it belongs to an individual sole trader whose registered business name is VIA VENTURES; "LOOK PALETTE" is neither the entity nor a registered business name | ABN Lookup 2026-12-11; owner confirmation (`OWNER-DECISIONS.md` §1–§2) | Rewrite: "one of the websites of VIA VENTURES, a registered business name of an individual sole trader (ABN 38 181 104 715)" |
| T3 | 1(b) "By using, browsing and/or reading the Website … you agree to be bound" | Browsewrap acceptance; enforceability of individual terms (especially limitations) is weaker without active assent, particularly in the US | — | Retain the concept, keep consumer terms modest; **legal review** |
| T4 | 1(c), 2(a) changes take "immediate effect" | Acceptable for a free site if not retroactive; add "last updated" | — | Rewrite |
| T5 | 3 "Registration to use the Purchase Services" (username, mailing address, telephone, password, "Other") | **Obsolete**: no accounts; template list item "(vi) Other" | TA §1 | Remove |
| T6 | 3(d) "not of legal age to form a binding contract" | Relevant only if contracts are formed; children's use needs a separate decision | — | Replace with an age statement **[OWNER]** |
| T7 | 4 "Your obligations as a Member" (password, membership) | **Obsolete** | — | Remove; keep a short acceptable-use clause |
| T8 | 4(a)(vii) "affiliate links … may be removed … and may result in termination" | Confusing: Look Palette itself plans affiliate links; the clause was about user-posted links (users cannot post anything) | — | Remove |
| T9 | 4(a)(viii) "any automated use of the Website … is prohibited" | Overbroad (blocks search engines, accessibility tools); keep a scraping/abuse restriction | — | Rewrite |
| T10 | 5 "Purchase of Products and Returns Policy", PayPal, receipts, 30-day refunds | **Obsolete**: no payments or returns | TA §1 | Remove |
| T11 | 6 "Warranty" (repair, replace, "sole and exclusive warranty", implied warranties limited) | **Obsolete**, and 6(e)–(f) attempt to limit guarantees that the Australian Consumer Law does not allow to be excluded | `REGULATORY-RESEARCH.md` A5 | Remove |
| T12 | 7 "Delivery", including "SEASON PALETTE asks that you" | **Obsolete**; leftover prior brand name "SEASON PALETTE" | — | Remove |
| T13 | 8 Copyright and IP | Concept correct; overlong; does not address what visitors may do with palettes and PNGs they generate | TA §3.7–3.8 | Rewrite with a clear personal-use permission |
| T14 | 9 Privacy | Refers to "Purchase Services" | — | Rewrite (one line, link) |
| T15 | 10(a)–(b) disclaimers about "Products" depicted on the Website | Obsolete product wording; the colour-accuracy idea is useful (screens differ) | — | Rewrite as colour-accuracy clause |
| T16 | 10(c) consumer law savings clause | Correct and necessary | ACL | **Retain** (rewritten) |
| T17 | 10(d)–(e) broad exclusions, "as is", list of losses including "e-commerce transacted on the Website", "Delivery Services" | Partly obsolete; breadth may be unfair in a consumer standard-form contract | `REGULATORY-RESEARCH.md` A4 | Rewrite narrowly; **legal review** |
| T18 | 11(a) liability capped at "the most recent Purchase Price paid … or resupply" | Obsolete basis (no price is paid) | — | Rewrite; **legal review** |
| T19 | 11(b) no liability for "any direct … damages … however caused" | Overbroad; may be unenforceable or an unfair term; conflicts with 10(c) | A4 | Remove or narrow; **legal review** |
| T20 | 11(c)–(d) user content, Delivery Services | Obsolete (no user content, no delivery) | — | Remove |
| T21 | 12 termination, "closing your accounts", "membership", partner termination, commercial viability | Obsolete | — | Replace with a short "we may restrict access for misuse" clause |
| T22 | 13 indemnity (incl. "legal fees on a full indemnity basis", "any Content you post", "transacting on the Website") | Obsolete basis; broad consumer indemnities are a common unfair-contract-terms concern | A4 | Remove, or narrow to deliberate misuse; **legal review** |
| T23 | 14(c)(ii) "appointed by the **President of the 30**" | **Unfilled template placeholder** | Brief; `docs/IMPLEMENTATION-PLAN.md` | Remove the clause |
| T24 | 14(c)(iv) "The mediation will be held in **30**, Australia" | **Unfilled template placeholder** | same | Remove |
| T25 | 14(e) "If **30** have elapsed after the start of a mediation" | **Unfilled template placeholder** | same | Remove |
| T26 | 14 compulsory pre-litigation mediation, equal cost sharing | Disproportionate for a free consumer website; cost-sharing may deter consumer claims | A4 | Replace with "contact us first" (no compulsion) **[LEGAL]** |
| T27 | 15 "intended to be viewed by residents of Australia"; exclusive venue Victoria | Contradicts the intended US audience. Exclusive foreign venue clauses may not bind US consumers | U-section | Rewrite; **legal review** |
| T28 | 16 governing law Victoria "notwithstanding mandatory rules"; "The validity of this governing law clause is not contested" | Cannot override mandatory consumer law; the second sentence is meaningless boilerplate | A5 | Retain Victoria only if confirmed **[OWNER/LEGAL]**; remove the rest |
| T29 | 17 "Both parties … having taken the opportunity to obtain independent legal advice" | Untrue for consumers; inappropriate in a consumer document | — | Remove |
| T30 | 18 Severance | Fine | — | Retain |
| T31 | Whole document | Missing: what the site is; assessment and colour limitations; colour-accuracy; external links and future retailers; acceptable use; contact; effective date | — | Add |

## 4. Affiliate Disclosure (appended to the Terms)

| ID | Text | Issue | Treatment |
|---|---|---|---|
| A1 | Heading "1. About The Website" repeated after clause 18 | Structural duplicate (two sections with the same name) | Move to its own page or section |
| A2 | "may receive compensation for recommendations" | Premature: there are no affiliate links, sponsored content or commissions today | Do not publish until affiliate links exist (`AFFILIATE-DISCLOSURE-DRAFT.md`) |
| A3 | "Where required, we adhere to the ACCC guidelines" | Vague and unverifiable; ACCC has no single "affiliate guidelines" instrument named here; the US audience is governed by the FTC | Remove |
| A4 | Compensation "money, services, products, discounts, or special access … could exist without any action from a website visitor" | Broad catch-all; accurate disclosure should say what exists | Rewrite when relevant |
| A5 | "provided for your protection and to fully disclose any relationship" | "fully" is an absolute claim | Rewrite |

## 5. Other legal and tracking content on the site

| Location | Text | Status |
|---|---|---|
| Consent banner and dialog (preview only) | Names GA4, Clarity, Meta; "They stay off unless you turn them on"; "Strictly necessary … Neither is sent to us or to anyone else" | Accurate for the implemented behaviour; not shown in production. Must be re-checked with the policy when analytics are restored |
| Quiz intro | "Your answers stay in your browser. Nothing is uploaded…" (T14.8: "Answers stay in your browser. No uploads, account or email needed.") | Accurate (TA §5) |
| FAQ "What happens to my answers?" | Accurate; links to the policy "for information about data currently collected" | Accurate |
| FAQ / guides: "The image is created on your device" (T14.8 guide: "…as a PNG on your device") | Accurate (TA §3.8) | Accurate |
| Colour picker page: "Upload a photo" | Not a privacy claim, but "upload" implies a server; nothing is uploaded | Copy suggestion only. T14.8: "Your image stays on this device." |
| Shop preview `AffiliateDisclosure` | "at no extra cost to you. It never affects which colours we show." | Preview only; unsupported until verified (see affiliate draft) |
| Newsletter consent (preview only) | Version `2026-12-09.1` | Accurate for the design; British "colour" on a US-facing form |
| Waitlist and contact forms | No privacy link or notice | Gap (TA F3) |
