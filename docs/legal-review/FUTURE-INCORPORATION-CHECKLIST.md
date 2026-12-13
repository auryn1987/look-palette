# Future incorporation checklist (planning only)

**This is a planning list, not an instruction to incorporate.** Today
Look Palette is operated by an Australian sole trader trading as VIA
VENTURES (ABN 38 181 104 715). VIA VENTURES Pty Ltd does not exist. The
owner will incorporate only when there is a commercial or operational
reason, for example publishing a native app under an Apple Developer
organisation account so that the seller shown is the company rather than
a personal name. Prepared 2026-12-11. Get accounting and legal advice
before acting on any item.

## 1. Company registration

- [ ] Check the name "VIA VENTURES PTY LTD" is available (ASIC); register the company (ASIC fee; directors, shareholders, registered office, principal place of business, replaceable rules or a constitution)
- [ ] Director ID for each director (required before appointment)
- [ ] Company registers, minutes and share certificates; annual review fee and solvency resolution each year
- [ ] Registered office address: decide whether it can be an accountant's or a virtual office, so no home address appears on the public register

## 2. New ABN, ACN and tax registrations

- [ ] The company gets its own **ACN** (on registration) and needs its own **ABN**; the sole-trader ABN does not transfer
- [ ] GST registration if required or chosen (the sole-trader ABN is not registered for GST today)
- [ ] Company bank account; payment providers and payouts in the company's name
- [ ] Decide whether the sole-trader ABN stays active (other activities) or is cancelled later

## 3. Business names

- [ ] **VIA VENTURES**: once the company trades as "VIA VENTURES PTY LTD" it is exempt under its own name; decide whether to cancel the sole-trader business name or transfer it to the company (ASIC transfer process)
- [ ] **LOOK PALETTE** (and other brands): if registered to the sole trader by then, transfer each to the company; if not, register each brand the company trades under (see `OWNER-DECISIONS.md` §3)
- [ ] Update the name shown in written communications and on the website (Business Names Registration Act ss 19–20)

## 4. Intellectual property and digital assets

- [ ] Written **assignment** from the sole trader to the company of: copyright in the website code, content, palette data, guides, images and design; the Look Palette name and logo goodwill; any trade marks (consider filing a trade mark for LOOK PALETTE with IP Australia, and in the US if the brand is used there)
- [ ] Confirm ownership of third-party assets (fonts, images, licensed content) and whether licences are transferable
- [ ] GitHub repository and organisation ownership; CI secrets and environments
- [ ] Social media accounts (Facebook, Instagram, X, Bluesky, Threads, YouTube, TikTok): business accounts in the company's name where the platform allows

## 5. Domain ownership

- [ ] Transfer `lookpalette.com` registrant to the company (registrar's change-of-registrant process; watch for transfer locks)
- [ ] Cloudflare account and zone ownership (company account or company as account owner)
- [ ] Email domain authentication (SPF, DKIM, DMARC) unchanged by the transfer; Google Workspace billing entity

## 6. Service provider contracts

For each, either change the contracting party or open a new company account and migrate:

- [ ] Cloudflare (Workers Paid), Convex, Google Workspace, Vercel (if still used), Brevo, GitHub
- [ ] Data processing terms/DPAs accepted in the company's name
- [ ] Billing, invoices and tax invoices in the company's name
- [ ] API keys and secrets re-issued under company accounts where accounts change

## 7. Affiliate accounts

- [ ] Channel3 and any affiliate networks (Impact or others): check whether accounts can be transferred or must be closed and reopened; payout details, tax forms (for example US W-8BEN-E for a company rather than W-8BEN for an individual)
- [ ] Re-accept program terms as the company; check disclosure obligations do not change

## 8. Customer and subscriber data

- [ ] Waitlist, contact messages and (if launched) newsletter subscribers move from the sole trader to the company: a change of the entity holding personal information
- [ ] Privacy Policy already allows transfer on a business transfer (draft §7); still tell people about the new operator before or at the change, and update the Spam Act sender identity
- [ ] Newsletter consent records and suppression lists move intact; Brevo account ownership
- [ ] **[LEGAL]** confirm whether any fresh notice or consent is needed

## 9. Privacy Policy and Terms of Use

- [ ] Update the **operator block** in both documents (it is kept in one place in each draft so it can be swapped): company name, ACN, ABN, state; remove the sole-trader wording
- [ ] Update the "Last updated" date; notify materially affected people
- [ ] Affiliate disclosure, newsletter footer (sender identity, postal address) and app store listings updated together
- [ ] Re-check whether the Privacy Act small business exemption still applies to the company (turnover is assessed for the entity; `REGULATORY-RESEARCH.md` A1)

## 10. Apple and Google developer accounts

- [ ] **Apple Developer Program, organisation account**: requires a legal entity with a **D-U-N-S Number** (free from Dun & Bradstreet for Apple developers, takes time), a company website on its domain, and authority to bind the company. Sole traders enrol as individuals, and the seller name shown is the personal name, which is the owner's stated reason to incorporate. Check Apple's current requirements at the time
- [ ] **Google Play Console, organisation account**: also needs a D-U-N-S Number and organisation verification; check current requirements
- [ ] App privacy disclosures (Apple privacy labels, Google Play Data safety) consistent with the Privacy Policy
- [ ] App-specific terms (end user licence, in-app purchases if any, refunds via the stores)

## 11. Accounting and tax

- [ ] Accountant's advice on timing, the company's tax position, and moving assets (possible CGT or small business concessions on transferring goodwill and IP)
- [ ] Separate books from the start date; contracts and invoices from that date in the company's name
- [ ] Insurance (professional indemnity, cyber) in the company's name if taken out
- [ ] Record the cut-over date for every item above

## Not to do now

No company registration, business-name registration or transfer, payment,
account migration or change to any document is authorised by this list.
