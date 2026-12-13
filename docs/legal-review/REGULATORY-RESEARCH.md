# Preliminary regulatory research (Phase C)

**Preliminary research by an AI agent, 2026-12-11. Not legal advice and not a
compliance opinion.** It identifies which rules are likely to matter, what
they require, and what remains uncertain, so the owner can decide where
professional advice is worth paying for. Nothing here concludes that Look
Palette is, or will be, compliant.

## How sources were used

All dates accessed are **2026-12-11**. Official sources only. Access method
is stated because it affects confidence:

- **Read**: the page itself was loaded and read.
- **Search**: the official page was located and its content taken from the
  search engine's extract; the page could not be loaded directly. Several
  Australian government sites (oaic.gov.au, acma.gov.au) returned HTTP 403
  to automated requests, and ag.gov.au timed out. A human reviewer should
  open these links before relying on the detail.
- **Known**: well-established provision cited from the statute without a
  fresh lookup this session. Lowest confidence of the three; verify.

Facts about Look Palette used below: operated by an Australian **sole
trader** in Victoria trading under the registered business name **VIA
VENTURES**, ABN 38 181 104 715 (owner-confirmed and verified on ABN Lookup,
2026-12-11; not GST-registered; not a company), annual turnover unknown
but presumed small **[OWNER]**, collects email addresses (waitlist), contact messages,
and nothing else server-side; no tracking in production; plans affiliate
commerce for US consumers and an email newsletter.

## Summary table

| ID | Jurisdiction | Topic | Likely relevance now | Relevance at commercial launch | Advice recommended? |
|---|---|---|---|---|---|
| A1 | Australia | Privacy Act coverage and small business exemption | **Uncertain** (turnover; policy promise) | Higher (advertising, data sharing) | **Yes** |
| A2 | Australia | APP 1 privacy policy contents; APP 5 notices; APP 8 overseas disclosure; APP 12 access | If A1 applies, or as best practice | Same | With A1 |
| A3 | Australia | Statutory tort for serious invasions of privacy | Applies to everyone; low risk with current practice | Low–medium | No (monitor) |
| A4 | Australia | Australian Consumer Law: misleading conduct, unfair contract terms | **Yes** | Yes | **Yes** for Terms limitations |
| A5 | Australia | Consumer guarantees cannot be excluded | Yes (drafting constraint) | Yes | With A4 |
| A6 | Australia | Spam Act 2003 | **Yes, for any launch email to the waitlist** | Yes (newsletter) | Optional |
| A7 | Australia | Children's Online Privacy Code | Uncertain (depends on A1 and audience) | Same | With A1 |
| A8 | Australia | ACCC: disclosure of commercial relationships | No (no affiliate links yet) | **Yes** | Optional |
| A9 | Australia | APP 1.7–1.9 automated decision transparency (from 10 Dec 2026) | Unlikely (the assessment makes no decision affecting rights, and runs on the device) | Unlikely | No |
| A10 | Australia | Business Names Registration Act 2011: is "Look Palette" a name the business is carried on under? | **Possible** | More likely (affiliate income, email, app store) | **Yes** (or ASIC) |
| U1 | United States | FTC Act §5: privacy and other statements must be truthful | **Yes** | Yes | No |
| U2 | United States | FTC Endorsement Guides (affiliate disclosure) | No | **Yes** | Optional |
| U3 | United States | CAN-SPAM | Yes, for a launch email to US recipients | Yes | No |
| U4 | United States (California) | CalOPPA privacy policy requirements | **Yes, likely** (no size threshold) | Yes | No |
| U5 | United States (California) | CCPA/CPRA | **Unlikely** (thresholds) | Re-check with growth and advertising | Later |
| U6 | United States (other states) | Comprehensive state privacy laws | Unlikely (thresholds) | Re-check | Later |
| U7 | United States | COPPA | Low (general audience) | Low | No |
| U8 | United States | FTC rule on consumer reviews and testimonials | No | Yes (editorial shopping content) | Optional |
| I1 | EU / UK | GDPR / UK GDPR territorial scope | Unlikely today | **Possible if behavioural analytics return** | **Yes**, before analytics |
| I2 | Other | NZ, Canada and others | Unlikely | Re-check if targeted | No |

## Australia

### A1. Privacy Act 1988 (Cth): does it apply?

- **Requirement.** The Act and the Australian Privacy Principles (APPs)
  apply to "APP entities". A business with annual turnover of **$3 million
  or less** is generally exempt ("small business operator"), but the
  exemption does not apply to, among others, businesses that **trade in
  personal information** (provide a benefit to collect it, or disclose it
  for a benefit, without consent or legal authority), health service
  providers, and Commonwealth contractors. Turnover counts all income from
  all sources. A small business can **opt in** (s 6EA).
- **Sources.**
  - OAIC, *Small business*: https://www.oaic.gov.au/privacy/privacy-guidance-for-organisations-and-government-agencies/organisations/small-business (Search; 403 on direct load)
  - OAIC, *Opting in to the Privacy Act*: https://www.oaic.gov.au/privacy/privacy-guidance-for-organisations-and-government-agencies/organisations/opting-in-to-the-privacy-act (Search)
  - OAIC determination, *Clearview AI* [2021] AICmr 54 (disclosing personal information for a benefit removes the exemption): https://www.oaic.gov.au/__data/assets/pdf_file/0016/11284/Commissioner-initiated-investigation-into-Clearview-AI,-Inc.-Privacy-2021-AICmr-54-14-October-2021.pdf (Search)
- **Applicability.** Look Palette is very probably under $3 million. It
  does not sell or exchange lists today. **Uncertain areas:** (1) whether
  re-enabling the Meta Pixel or similar advertising tools, or any future
  data arrangement with Channel3 or retailers, would be "disclosing personal
  information for a benefit"; (2) the effect of the current policy's
  unconditional promise ("We adhere to the Australian Privacy Principles").
  Even if the Act does not apply, a published promise that is not kept is a
  potential misleading-conduct issue under the ACL (A4) and FTC Act (U1).
- **Uncertainty.** Reform proposals to remove or narrow the small business
  exemption have been discussed for years; this research did not confirm
  any enacted change. Verify current law before relying on the exemption.
- **Advice:** **Recommended.** Decide one of: (a) state that Look Palette
  follows the APPs (voluntarily or by opting in) and then operate
  accordingly; or (b) describe practices accurately without claiming APP
  compliance. The draft policy is written so it is accurate under either.

### A2. APP content requirements (if the APPs apply, or as a benchmark)

- **Requirement (Known; APPs in Schedule 1 of the Act).** APP 1.4: a policy
  must cover the kinds of information collected and held, how it is
  collected and held, purposes, how to access and correct it, how to
  complain and how complaints are handled, whether information is likely to
  be disclosed overseas and, if practicable, the countries. APP 5: a
  collection notice at or before collection (identity and contact details,
  purpose, consequences of not providing, disclosures, overseas recipients,
  policy link). APP 8: accountability for overseas disclosures. APP 12/13:
  access and correction; no charge for making a request, and any charge for
  giving access must not be excessive. APP 11.2: destroy or de-identify
  information no longer needed.
- **Sources.** OAIC, *APP guidelines, Chapter 1*: https://www.oaic.gov.au/agencies-and-organisations/app-guidelines/chapter-1-app-1-open-and-transparent-management-of-personal-information (Search). Consolidated APP guidelines PDF: https://www.oaic.gov.au/__data/assets/pdf_file/0019/258121/Consolidated-APP-guidelines.pdf (Search)
- **Applicability.** Even if exempt, these are a sensible structure for the
  policy, and they map closely onto what US and international readers
  expect. The drafts follow them.
- **Gaps they reveal:** no collection notice at the forms (APP 5), no
  retention/destruction practice (APP 11.2), unnamed overseas countries
  (APP 8 / 1.4(g)), and a fee for access requests (APP 12).

### A3. Statutory tort for serious invasions of privacy

- **Requirement.** Schedule 2 to the Privacy Act (inserted by the Privacy
  and Other Legislation Amendment Act 2024) creates a cause of action for
  serious invasions of privacy (intrusion upon seclusion or misuse of
  information), committed intentionally or recklessly, where there is a
  reasonable expectation of privacy. Commenced **10 June 2025**; applies to
  conduct after that date. It is not limited to APP entities.
- **Sources.** OAIC, *Statutory tort for serious invasions of privacy*:
  https://www.oaic.gov.au/privacy/your-privacy-rights/more-privacy-rights/statutory-tort-for-serious-invasions-of-privacy (Search). Act as made:
  https://www.legislation.gov.au/C2024A00128/asmade/2024-12-10/text/original/pdf (Search)
- **Applicability.** Low with current practice. It is a reason to keep the
  assessment tracker-free and not to record sessions where answers about
  physical characteristics could be captured.
- **Advice:** not needed now.

### A4. Australian Consumer Law: misleading conduct and unfair contract terms

- **Requirement.** ACL s 18 prohibits misleading or deceptive conduct in
  trade or commerce (including statements in privacy policies and
  disclosures, and claims such as "at no extra cost"). Since **9 November
  2023**, using or relying on **unfair terms in standard form consumer
  contracts** is prohibited and attracts penalties (for a company, up to the
  greatest of $50 million, three times the benefit, or 30% of adjusted
  turnover). A term is unfair if it causes a significant imbalance, is not
  reasonably necessary to protect legitimate interests, and would cause
  detriment. Examples of risk: broad indemnities, one-sided liability
  exclusions, unilateral variation without notice.
- **Sources.** ACCC, *Contracts*: https://www.accc.gov.au/consumers/buying-products-and-services/contracts (Search). ACCC media release on the 2023 penalties: https://www.accc.gov.au/media-release/accc-welcomes-new-penalties-and-expansion-of-the-unfair-contract-terms-laws (Search)
- **Applicability.** The website Terms are a standard form consumer
  contract to the extent they bind anyone. A free website is lower risk, but
  the current Terms contain exactly the clause types ACCC flags (T19, T22,
  T26). Whether a free website's terms are "in trade or commerce" and
  "supplied" for these purposes is a legal question; the safe course is to
  draft as if they are.
- **Advice:** **Recommended** for the liability and indemnity clauses.

### A5. Consumer guarantees cannot be excluded

- **Requirement (Known; ACL ss 54–64).** Guarantees for goods and services
  supplied to consumers cannot be excluded, restricted or modified (s 64);
  a term purporting to do so is void. Terms must not mislead consumers about
  these rights.
- **Source.** Competition and Consumer Act 2010, Schedule 2:
  https://www.legislation.gov.au/C2004A00109/latest/text (Known)
- **Applicability.** Whether a free website "supplies services" to
  consumers is uncertain. The draft keeps a savings clause ("nothing in
  these terms excludes rights you have under the Australian Consumer Law or
  other laws that cannot be excluded") and avoids blanket exclusions.

### A6. Spam Act 2003 (Cth)

- **Requirement.** Commercial electronic messages (email with promotional
  content) with an **Australian link** must be sent with **consent**
  (express or inferred), must **identify the sender** (accurate name or
  business name and contact details; ACMA suggests the legal name or name
  and ABN), and must contain a **functional unsubscribe** facility that is
  honoured within **5 working days**, free, and works for at least 30 days
  after sending. A message has an Australian link if, among other things,
  it originates in Australia or the sender is an individual or organisation
  in Australia (s 7). The Act has no small-business exemption (Known; verify).
- **Sources.** ACMA, *Avoid sending spam*: https://www.acma.gov.au/avoid-sending-spam (Search; 403 on direct load). ACMA fact sheet: https://www.acma.gov.au/sites/default/files/2024-05/Fact%20sheet%20-%20email%20and%20SMS%20unsubscribe%20rules.pdf (Search). Act: https://www.legislation.gov.au/C2004A01214/latest/text (Search)
- **Applicability.** **Yes.** Look Palette is in Australia, so its emails to
  any country have an Australian link. The waitlist sign-up is express
  consent **for the stated purpose** ("let you know when seasonal shopping
  is ready"). A launch announcement fits that purpose; a newsletter or
  ongoing promotions would not. Each email must identify Look Palette and
  include an unsubscribe. Keep evidence of consent (the form wording and
  the record's creation time; the source field already records which form).
- **Uncertainty.** Whether the stated purpose covers more than one email
  (for example "shopping is live" plus a reminder). Keep to one or two
  launch messages unless people opt into more.

### A7. Children's Online Privacy Code

- **Requirement.** The Privacy and Other Legislation Amendment Act 2024
  requires the OAIC to develop a Children's Online Privacy Code for social
  media, relevant electronic services and designated internet services
  likely to be accessed by children. An exposure draft was released on 31
  March 2026, and the OAIC said the code would be in place by 10 December
  2026. Breach of the code is a breach of the Privacy Act.
- **Sources.** OAIC, *Children's Online Privacy Code*: https://www.oaic.gov.au/privacy/privacy-registers/privacy-codes/childrens-online-privacy-code (Search; 403 on direct load). Attorney-General, *Draft Children's Online Privacy Code released* (31 March 2026): https://ministers.ag.gov.au/media-centre/draft-childrens-online-privacy-code-released-31-03-2026 (Search)
- **Applicability.** **Uncertain.** It binds APP entities, so it likely does
  not reach an exempt small business (A1). A seasonal colour and fashion
  site may be "likely to be accessed by children" (teenagers). Registration
  and final text were **not confirmed** this session.
- **Advice:** together with A1.

### A8. ACCC: disclosing commercial relationships

- **Requirement.** The ACCC treats undisclosed paid relationships, including
  affiliate and referral links, as potentially misleading (ACL s 18, s 29).
  Its 2023 social-media sweep found 81% of reviewed influencers' posts raised
  concerns, mainly undisclosed brand relationships and vague labels.
- **Sources.** ACCC, *Scrutiny of influencers and businesses for misleading
  advertising and online reviews continues*: https://www.accc.gov.au/media-release/scrutiny-of-influencers-and-businesses-for-misleading-advertising-and-online-reviews-continues (Search). ACCC, *Social media influencer testimonials and endorsements*: https://www.accc.gov.au/system/files/social-media-influencer-testimonials.pdf (Search)
- **Applicability.** Not now. At launch, the affiliate disclosure (draft)
  addresses both ACCC and FTC expectations. The existing sentence "Where
  required, we adhere to the ACCC guidelines" should not be reused.

### A9. Automated decision transparency (APP 1.7–1.9, from 10 December 2026)

- **Requirement.** APP entities must disclose in their privacy policy where
  a computer program makes or substantially informs decisions that could
  significantly affect an individual's rights or interests.
- **Source.** OAIC fact sheet: https://www.oaic.gov.au/__data/assets/pdf_file/0021/269013/APP-1.7-1.9-Transparency-Obligation-Fact-Sheet.PDF (Search)
- **Applicability.** Unlikely: the assessment produces an educational
  suggestion on the visitor's own device and no decision about the person
  is made or retained by Look Palette. Record the reasoning.

### A10. Business names (added 2026-12-11)

- **Requirement.** Carrying on a business in Australia under a name not
  registered to the entity is an offence (s 18), unless an exemption
  applies: an individual under their own name, a company under its own
  name, a partnership under all partners' names, or a prescribed
  category (s 18(2); ASIC RG 235.28–235.30). A registered name must appear
  in written communications and at places open to the public (ss 19–20).
- **Sources.** ASIC RG 235 (August 2013): https://download.asic.gov.au/media/1247075/rg235.pdf (Read). ASIC, *Register a business name*: https://www.asic.gov.au/for-business-and-companies/business-names/register-a-business-name (Search). Act: https://www.legislation.gov.au/C2011A00126/latest/text (definitions Read from the 2011 as-made text via WIPO Lex; s 18(2) from RG 235 and a summary).
- **Applicability.** VIA VENTURES is registered. "LOOK PALETTE" is not
  registered to anyone (ABN Lookup, 2026-12-11). RG 235 does not address
  brand or website names. Because the website presents itself as "Look
  Palette" and will earn income and send email under that name, it may be
  a name the business is carried on under. Finding and options:
  `OWNER-DECISIONS.md` §3.
- **Uncertainty.** No guidance found on brand names; the current
  compilation of s 18 and reg 4 was not read verbatim.

## United States

### U1. FTC Act section 5 (deception)

- **Requirement (Known).** Statements in a privacy policy or on a website
  must be truthful and not misleading; breaking a privacy promise or
  overstating protections can be a deceptive practice.
- **Source.** FTC, *Privacy and Security* business guidance: https://www.ftc.gov/business-guidance/privacy-security (Known; not loaded this session)
- **Applicability.** **Yes**, once Look Palette markets to US consumers
  (arguably already, as US English content is public). Main implication:
  say only what is verified (see `LEGAL-CLAIM-TRACEABILITY.md`), and
  update the policy before practices change.

### U2. FTC Endorsement Guides (16 CFR Part 255, revised 2023)

- **Requirement.** Material connections, including affiliate commissions,
  must be disclosed **clearly and conspicuously**, close to the
  recommendation or link, where readers will see it without clicking. No
  set wording; "paid link" next to a link can be adequate. The Guides are
  not regulations, but failure to follow them can lead to action under §5.
- **Sources.** FTC, *FTC's Endorsement Guides: What People Are Asking*:
  https://www.ftc.gov/business-guidance/resources/ftcs-endorsement-guides-what-people-are-asking (Search). Guides (2023): https://www.ftc.gov/system/files/ftc_gov/pdf/P204500%20Guides%20Concerning%20Endors%20and%20Testimonials.pdf (Search)
- **Applicability.** At affiliate launch. A disclosure only in the footer
  or a legal page is not enough; see the placement rules in the affiliate
  draft.

### U3. CAN-SPAM Act

- **Requirement.** Commercial email must not use false or misleading
  headers or subject lines, must identify itself as an advertisement where
  applicable, must include a **valid physical postal address** (a PO box or
  registered private mailbox is acceptable), and a working opt-out honoured
  within **10 business days**, free, requiring no more than an email address
  or a single page visit, and working for at least 30 days after sending.
  Prior consent is not required by CAN-SPAM (it is by the Spam Act).
- **Source.** FTC, *CAN-SPAM Act: A Compliance Guide for Business*:
  https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business (Search)
- **Applicability.** For any launch email to US recipients. The postal
  address is an owner decision (a PO box avoids publishing a home address).

### U4. California Online Privacy Protection Act (CalOPPA)

- **Requirement.** Operators of commercial websites that collect personally
  identifiable information from California residents must conspicuously post
  a privacy policy stating: categories of PII collected; categories of third
  parties it is shared with; how users can review and request changes; how
  users are notified of material changes; the **effective date**; how the
  site responds to **Do Not Track** signals; and whether **third parties may
  collect** PII about users' activities over time and across sites. No size
  threshold.
- **Sources.** California Attorney General, *Making Your Privacy Practices
  Public*: https://oag.ca.gov/sites/all/files/agweb/pdfs/cybersecurity/making_your_privacy_practices_public.pdf (Search). AB 370 (2013): https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=201320140AB370 (Search)
- **Applicability.** **Likely**, because the waitlist and contact form
  collect email addresses and names from anyone, including Californians.
  The draft includes an effective date, a change-notice clause and a Do Not
  Track statement.

### U5. California Consumer Privacy Act (as amended by the CPRA)

- **Requirement.** Applies to for-profit businesses doing business in
  California that meet any of: annual gross revenue above **$26,625,000**
  (2025–2026 adjusted figure; **$28,488,750 from 1 January 2027**); buy,
  sell or share personal information of **100,000 or more** California
  consumers or households a year; or derive **50% or more** of annual
  revenue from selling or sharing personal information. "Sharing" includes
  disclosure for cross-context behavioural advertising (for example
  advertising pixels).
- **Sources.** CPPA, *Updated monetary thresholds*: https://cppa.ca.gov/regulations/cpi_adjustment.html (Search). CPPA FAQ: https://cppa.ca.gov/faq.html (Search). CPPA, *Does my business need to comply*: https://cppa.ca.gov/pdf/business_comply.pdf (Search)
- **Applicability.** **Unlikely now.** Re-check if traffic grows and an
  advertising pixel is restored: the 100,000-consumer prong counts people
  whose information is shared for advertising, which a popular site can
  reach without large revenue. The draft avoids CCPA-specific claims but
  says Look Palette does not sell personal information (true today).

### U6. Other state comprehensive privacy laws

- **Requirement (Known, general).** About twenty states have comprehensive
  consumer privacy laws, mostly with thresholds based on numbers of
  residents (often 100,000, sometimes lower when data is sold) or revenue;
  a few (for example Texas and Nebraska) apply to businesses that are not
  "small businesses" under SBA standards, with some duties (for example on
  sensitive data) that reach small businesses too.
- **Source.** Not researched state by state this session.
- **Applicability.** Unlikely now. **[LEGAL]** review before restoring
  advertising tracking or reaching large US audiences. Honouring Global
  Privacy Control signals is required by several of these laws where they
  apply; consider it when analytics return.

### U7. COPPA (Children's Online Privacy Protection Rule, 16 CFR Part 312)

- **Requirement.** Applies to sites directed to children under 13, and to
  general-audience sites that have **actual knowledge** they collect
  personal information from a child under 13. The rule does not require
  asking visitors' ages. The rule was amended (published 22 April 2025;
  general compliance date about 22 April 2026).
- **Sources.** FTC, *Complying with COPPA: FAQ*: https://www.ftc.gov/business-guidance/resources/complying-coppa-frequently-asked-questions (Read). Final rule amendments: https://www.ftc.gov/legal-library/browse/federal-register-notices/16-cfr-part-312-coppa-final-rule-amendments (Search)
- **Applicability.** Low: the site is not directed to children. Add a
  statement that the site is not directed to children under 13, and a
  process to delete information if a child's data is discovered.
  Minimum-age wording is an owner decision.

### U8. FTC Rule on the Use of Consumer Reviews and Testimonials (16 CFR Part 465, 2024)

- **Requirement (Known).** Prohibits fake or AI-generated reviews,
  undisclosed insider reviews, review suppression and similar practices.
- **Source.** FTC: https://www.ftc.gov/business-guidance/advertising-marketing/endorsements-influencers-reviews (Search)
- **Applicability.** For future editorial shopping guides and any ratings.
  Not relevant now.

## International

### I1. GDPR and UK GDPR territorial scope

- **Requirement.** A controller outside the EU is subject to the GDPR where
  it (a) offers goods or services to people in the EU, or (b) **monitors
  their behaviour** in the EU (Art. 3(2)). The EDPB says mere accessibility
  of a website, an email address or contact details is **not** enough for
  (a); indicators include EU languages or currencies with ordering, or
  references to EU customers. Monitoring under (b) includes behavioural
  tracking and profiling online (for example through cookies or session
  replay) of people in the EU.
- **Source.** EDPB, *Guidelines 3/2018 on the territorial scope of the GDPR
  (Article 3)*: https://www.edpb.europa.eu/system/files/documents/files/file1/edpb_guidelines_3_2018_territorial_scope_after_public_consultation_en_1.pdf (Search)
- **Applicability.** **Unlikely today**: no tracking, US/Australian focus,
  no EU-specific offering. **Possible if GA4 and especially Clarity session
  replay are restored** without excluding EU visitors, because that can be
  "monitoring behaviour". The UK GDPR has the same test.
- **Advice:** **Recommended before restoring analytics.** (The owner closed
  the December 2026 analytics incident; this note is about future design
  only.)

### I2. Other jurisdictions

New Zealand's Privacy Act 2020 can apply to overseas agencies "carrying on
business" in New Zealand; Canada's PIPEDA applies to organisations with a
real and substantial connection to Canada. Neither is targeted. Not
researched further; re-check if marketing expands.

## What this means for the drafts

1. Describe only verified practices; avoid promises not implemented today
   (U1, A4).
2. Include an effective date, a change-notice process, a Do Not Track
   statement and the third-party-collection statement (U4).
3. Name providers and, once confirmed, the countries where data is stored
   (A2/APP 8 benchmark).
4. Give an access, correction and deletion route with no fee (A2).
5. Keep the Terms modest: no indemnity for ordinary use, no compulsory
   mediation, no cap based on a purchase price, a consumer-law savings
   clause (A4, A5).
6. Before any launch email: consent purpose, sender identity, unsubscribe,
   postal address (A6, U3).
7. Before affiliate links: link-adjacent disclosure (U2, A8).
8. Before analytics or advertising: policy update, consent, and a GDPR
   scope check (I1, U5, U6).
