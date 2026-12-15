# Commercial launch legal checklist

Prepared 2026-12-11; revision 4 the same day. Two separate tracks. Track 1 is the current-website
remediation and does not depend on any future decision. Track 2 lists what
must be reviewed **before** each future capability goes live. Every item
needs the owner's approval; none is authorised by this document.

## Track 1 — Current website remediation (independent of T15)

Revision 4 (2026-12-11). Status in brackets. The definitive blocker list
is in `CHANGES-AND-PUBLICATION-BLOCKERS.md`.

| # | Step | Status |
|---|---|---|
| 1.1 | Independent review of this package (ChatGPT, Claude) | **Next** |
| 1.2 | Owner decisions O1–O15 | **Done** (approved 2026-12-11) |
| 1.3 | Professional review | Before commercial launch or earlier where needed (O11); not a blocker for this track |
| 1.4 | Close V1 (Disable RUM rule) | Open (blocker B-5) |
| 1.5 | First monthly privacy review incl. O15 deletion, logged | Open (blocker B-4); owner, separately |
| 1.6 | Implementation PR (separate approval): replace the legacy Svelte sources with the approved text; "Last updated" dates; remove the appended Affiliate Disclosure; rename to "Terms of Use"; add a one-line notice and policy link at the waitlist and contact forms; update `tests/public-content.test.ts` to forbid the old phrases ("Purchase Services", "President of the 30", "WORLDWIDE", "credit card", "Google Adwords") | Open (blockers B-2, B-3); T14 is in production, so no release conflict |
| 1.7 | Technical re-verification of every row in `LEGAL-CLAIM-TRACEABILITY.md` against the release being deployed, plus the production re-probe (V5) | Open (blocker B-6) |
| 1.8 | Deploy through the normal approved production workflow; verify the pages | Open (separate approval) |
| 1.9 | After publication: update the policy when NEL is disabled (O14) and when Vercel is retired (O6) | Follow-up |

## Track 2 — Before each future capability

### 2.1 Channel3 shopping functionality / commercial product recommendations

- [x] LOOK PALETTE and VIA VENTURES are registered business names under the owner's sole-trader ABN (confirmed by the owner 2026-12-15); drafts may call them registered business names
- [ ] Channel3 written answers received (`docs/CHANNEL3-READINESS.md` §6) and agreement accepted; Publisher Terms §5 (end-user terms protecting Channel3 IP) and §9 (disclosure near links) reflected in the Terms
- [ ] Terms of Use: add "Shopping features": prices and availability come from retailers and can change; purchases are with the retailer; we do not handle orders, delivery, returns, refunds or warranties; product images and descriptions belong to retailers
- [ ] Privacy Policy: what product-browsing data is processed (search terms, selected season, filters); whether any is logged or sent to Channel3; any caching; Channel3 as a provider with its location
- [ ] Colour-matching claims ("matches your palette") verified against the matcher's evaluation and phrased as guidance
- [ ] Shop pages keep the assessment answers out of every request
- [ ] Hosting plan: commercial use permitted (Vercel Hobby is non-commercial; Cloudflare Workers Paid is fine)
- [ ] Terms §2A and Privacy §4.4 from `SHOPPING-AMENDMENTS-DRAFT.md` (2026-12-15) finalised and published before launch, including that product photos load from Channel3's servers (visitors' IP address and browser details reach Channel3)
- [ ] Merchant list decided during initial catalogue creation, against `docs/SHOP-MERCHANT-POLICY.md` (owner decision 2026-12-15)
- [x] Disclosure wording decisions (owner, 2026-12-15): no "at no extra cost to you"; no absolute claim that commissions never influence selection; say recommendations from participating retailers are based on seasonal suitability
- [ ] Provider-hosted images: acceptable in principle (owner, 2026-12-15), subject to written permission from Channel3/retailers and the Privacy §4.4 disclosure
- [ ] API usage alerts in place before commercial activation (owner decision 2026-12-15; `docs/SHOP-OPERATIONS.md`)

### 2.2 Affiliate links

- [ ] `AFFILIATE-DISCLOSURE-DRAFT.md` finalised; every "Unverified" claim resolved or removed
- [ ] Link-adjacent disclosures implemented in each placement (§2 of that draft) and checked on mobile
- [ ] Privacy Policy: retailer and network cookies set on their own sites after a click; any click identifiers or redirect logging by Look Palette; `rel="sponsored"` usage (SEO, not legal)
- [ ] Network/program terms reviewed for required disclosure wording
- [ ] Decide on the Impact.com verification tag

### 2.3 Newsletter activation

- [ ] All `docs/NEWSLETTER.md` §11 gates closed (they are all open)
- [ ] Privacy Policy section: purpose, data held (email, season, consent records, status history), Brevo as processor and its location, double opt-in, unsubscribe and preferences page, open/click tracking by Brevo (gate 3 decision), retention of unsubscribed and suppressed records, deletion vs suppression list
- [ ] Spam Act: consent wording reviewed (American spelling "color" on a US-facing form); sender identification (A1 legal name/ABN); unsubscribe honoured within 5 working days (already immediate)
- [ ] CAN-SPAM: physical postal address in every campaign footer; no misleading subject lines
- [ ] Waitlist members are **not** added; any invitation needs a fresh opt-in
- [ ] Children: minimum-age decision applied to the form if chosen

### 2.4 Analytics enabled

- [ ] Cloudflare Web Analytics (RUM) treated as analytics too: it stays disabled (Configuration Rule, and the auto-install site disabled per the hardening proposal) unless the policy and consent design cover it

- [ ] `docs/PRIVACY-REVIEW.md` §5 dashboard checklist done and recorded (GA4 form interactions off, retention, Google signals off; Clarity strict masking, consent required)
- [ ] Privacy Policy cookie section rewritten to list GA4 and Clarity, their cookies, purposes, providers, US processing, retention, and how to withdraw; "Do Not Track" statement revised (decide GPC handling)
- [ ] Consent banner wording re-checked against the policy (both describe the same vendors)
- [ ] GDPR/UK GDPR scope check for session replay and behavioural analytics (`REGULATORY-RESEARCH.md` I1): exclude or obtain consent appropriate to EU/UK visitors **[LEGAL]**
- [ ] Self-assessment and its continuation page still tracker-free (CI and a production probe)
- [ ] Policy published **before** `analyticsSuspended = false` ships

### 2.5 Advertising tracking enabled

- [ ] Everything in 2.4, plus the Meta Pixel (or other) settings: automatic advanced matching off, no assessment-derived audiences
- [ ] Privacy Policy: advertising purposes, "sharing" for cross-context behavioural advertising, how to opt out; reconsider the "we do not sell or share" statement
- [ ] Re-check Privacy Act small business exemption ("trading in personal information") and US state thresholds (CCPA 100,000-consumer prong) **[LEGAL]**
- [ ] Global Privacy Control handling decided

### 2.6a Native app or incorporation

- [ ] If a native app is published under an organisation developer account, or the business is otherwise incorporated, follow `FUTURE-INCORPORATION-CHECKLIST.md` (operator block in both documents, data transfer notice, accounts)
- [ ] App store privacy disclosures consistent with the Privacy Policy

### 2.6 Any premium service

- [ ] Separate approval of the product
- [ ] Full consumer-contract terms: price, billing, cancellation, refunds, consumer guarantees (ACL), automatic renewal laws in US states
- [ ] Payment provider named in the Privacy Policy; what payment data Look Palette does (not) receive
- [ ] Accounts: authentication provider, account deletion, data export
- [ ] Professional legal review strongly recommended

### 2.7 Editorial shopping guides and curated capsules

- [ ] Affiliate disclosure at the top of each guide
- [ ] No fabricated reviews, ratings or "tested" claims (FTC 16 CFR Part 465; ACL)
- [ ] Sponsored or gifted content labelled as such
- [ ] Colour-matching statements framed as guidance

## Standing rule

The Privacy Policy is updated and published **before** any new collection,
tracking or disclosure starts, never after. Each launch PR should include
a check that the policy text describes the behaviour being released.
