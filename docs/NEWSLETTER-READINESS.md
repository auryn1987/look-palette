# Newsletter readiness (T16.5)

Status: **reviewed by the owner, 2026-12-16 (decisions in §0). Not
activated.** `newsletterLaunched` stays `false`; nothing has been sent and
no production setting has changed. This document reviews every open item in
`NEWSLETTER.md` §11 and records the evidence. It covers the first issue,
the waitlist proposal, the privacy draft and the sending workflow. The
remaining activation work is in T17 (`T16-COMPLETION-REPORT.md` §4).

The subscriber infrastructure is reused as it is (T13): Convex
`subscribers`, Brevo with double opt-in, the webhook, scheduled
reconciliation, the preferences page and seasonal editions. This step adds
only the first issue, a renderer for the campaign body and a pre-send
check that calls the existing reconcile endpoint.

## 0. Owner decisions (2026-12-16)

- **Tracking:** turn off campaign click tracking at first, and open
  tracking too, where Brevo supports it. Owner test sends (§2) found no
  campaign-level click switch, so link rewriting is accepted in principle.
  The preferences-token security review and confirmation of the tracking
  behavior must come first, before activation.
- **IP blocking:** option B (§3). Keep blocking on, with the Worker
  address authorised.
  - **Applied by the owner on 2026-12-16** (§3, "Owner check").
  - This is subject to verification from the deployed Worker.
  - The Melbourne test doesn't show that egress is stable worldwide.
  - No dedicated egress IPs for now.
- **Unsubscribe sync:** a failed opt-out push must raise an immediate
  operational alert. This is a T17 activation requirement.
- **Waitlist:** no separate invitation email. Any invitation inside the
  shopping-launch announcement needs legal review first.
- **Privacy draft:** approved for future professional review.
- **Activation:** stays off.
- **Owner checks done on 2026-12-16:**
  - the tracking tests (§2);
  - the authorised-IP check (§3);
  - Google Workspace DKIM, which is already enabled.
- **Mailing address:** deferred until the professional legal review
  (§5).

## 1. Checklist review

Sources are listed in §8. "Desk" means documentation, not a test.

### Hard gates

| # | Requirement | Evidence now | Proposal | Next step |
|---|---|---|---|---|
| 1 | DOI evidence | Verified on staging 2026-12-10 (`NEWSLETTER.md` §6 steps 1–4). Code unchanged since, apart from `c6b3feb` (opt-outs) | Re-run steps 1–4 against the launch build | Launch test (**approval**) |
| 2 | Re-subscription and suppression, including `c6b3feb` | Steps 9–11 verified; the combined `emailBlacklisted` + `LP_CONSENT=withdrawn` PUT and the 404 handling are unit-tested only | Include one opt-out and one deleted-contact case in the launch test | Launch test (**approval**) |
| 3 | Click tracking on sensitive links | Desk: Brevo rewrites links in sent emails through its own redirect (help article on link redirection). A Brevo user reports campaign URL tracking can be turned off; Brevo staff say turning it off for transactional mail (the DOI email) is on request, for Enterprise. No official per-link opt-out found. Owner test sends 2026-12-16: links rewritten via `sendibt3.com`, destination and token intact, no campaign-level switch (§2) | Accept rewriting in principle (owner, 2026-12-16) | Token security review; confirm tracking behavior before activation |
| 4 | API IP restrictions vs Workers egress | Desk: Brevo authorises new IPs automatically during a learning phase, then blocks unknown IPs after 30 days with no new IP. Allowed IPs can be IPv4/IPv6 addresses or CIDR ranges. Measured 2026-12-16: Worker subrequests leave from `2a06:98c0:3600::103`, an address shared by all Cloudflare Workers. Owner check 2026-12-16: Brevo had auto-authorised that exact address | Option B applied 2026-12-16 (API-key blocking on) | Verify from the deployed Worker in the deliverability test (§4) |

### Configuration

| Requirement | Evidence now | Proposal |
|---|---|---|
| Deliverability (Gmail, Outlook, Yahoo, iCloud) | One Google Workspace sample (ordinary mail to `hey@` went to spam; Brevo DOI mail delivered). Owner campaign test 2026-12-16: Gmail inbox at once, with authentication passing | §4 test plan. Owner-controlled mailboxes only |
| Domain authentication | brevo-code, `brevo1/2._domainkey`, DMARC `p=none` present (§9 of `NEWSLETTER.md`). Google Workspace DKIM **enabled** (owner, 2026-12-16). Brevo campaign test: SPF, DKIM and DMARC pass | Done. Keep `p=none` and read reports for 2–4 weeks after launch |
| Production API key | None exists (correct) | Created only after approval of this step, named `look-palette-production`, stored only as the Worker secret. The test key is already revoked |
| Production list and segment | None (correct) | List "Look Palette newsletter"; segment "on that list **and** `LP_CONSENT` = confirmed". Created by `scripts/brevo-setup.mjs` after approval |
| Production DOI template | Test template 1 exists | Copy as "Look Palette newsletter: confirm your subscription". Same `{{ params.DOIurl }}` button, footer per §5 |
| Production webhook | Staging webhook 2734398: owner to delete | Delete the staging webhook first, then create the production one with its own token (`brevo-setup.mjs`) |
| Scheduled reconciliation | `*/15` trigger proven to fire on staging; a successful scheduled retry not proven | Add the Cron Trigger and token to production at activation. Verify one scheduled run completes a real retry during the launch test |
| Production Convex | `CONVEX_SERVER_SECRET` set by T14.6; `NEWSLETTER_BACKEND_ENABLED` unset, so newsletter functions fail closed | At activation, confirm the deployed functions match the launch build, then set `NEWSLETTER_BACKEND_ENABLED=true` |
| Production Worker secrets | None of the Brevo ones exist (correct) | Set at activation, per `NEWSLETTER.md` §11 |
| Confirmation and preferences URLs | Code ready | `NEWSLETTER_CONFIRMED_URL=https://lookpalette.com/newsletter/confirmed`; preferences links per gate 3 |
| Privacy Policy | No draft existed | Draft: `legal-review/NEWSLETTER-PRIVACY-DRAFT.md` (**approval**, professional review) |
| Consent wording | Version `2026-12-09.1`: "Yes, email me the Look Palette newsletter with colour and style notes for my season. I can unsubscribe at any time." | Change "colour" to "color" (site uses American English) as version `2027-…`, at activation. Otherwise suitable: specific, unticked, separate from the waitlist |
| Sender identity and footer | Not set | §5. Postal address deferred until professional legal review (owner, 2026-12-16). Private preview of the footer in issue 1's preview |
| Brevo data location (for the privacy disclosure) | Desk: Brevo's help centre says customer data is hosted in the EU (its own servers and Google Cloud); older versions name France, Germany and Belgium. DPA not reviewed | Owner reads Brevo's DPA (entity, sub-processors, transfers) before the privacy text is finalised |
| Plan limits | Free plan: 300 emails a day and "Sent with Brevo" branding (`NEWSLETTER.md` §1) | A list above about 300 needs a paid plan for a single-day send. Owner decision when the list nears that size |
| Retention | No newsletter retention rules exist | Proposed in the privacy draft (§8); add the manual steps to `RETENTION-AND-DELETION-PROCEDURE.md` before activation |
| Pre-send gate | Procedure only | Done in this step: `scripts/newsletter-presend.mjs` plus the manual checklist (§6) |
| Final smoke after activation | n/a | At activation (**approval**) |

## 2. Gate 3: click tracking

**What is exposed if Brevo rewrites links:**
- The DOI button already points at Brevo's own confirmation URL.
- The preferences link carries the preferences token in the URL fragment
  (`#t=`). A tracking redirect would pass the full URL through Brevo, which
  already stores the same token as `LP_PREF_TOKEN`.
- No visitor data or answers are in any link.

**Evidence: owner test sends, 2026-12-16** (to an owner-controlled Gmail
address only; no subscribers):
- **Authentication:** SPF, DKIM and DMARC all passed, and the message was
  delivered at once to the Gmail inbox. This is one sample, and it covers
  the Brevo-signed message only. Google Workspace DKIM (for ordinary
  `hey@` mail) was confirmed enabled separately on 2026-12-16.
- **No click-tracking switch:** the campaign settings have none. UTM
  tracking is off.
- **Account settings changed by the owner:**
  - per-contact tracking consent turned on;
  - tracking turned off for contacts whose consent is unknown.
- **Links still rewritten:** a second test send after those changes still
  routes links through Brevo's redirect domain (`sendibt3.com`).
- **Destination intact:** the original destination and the preferences
  token survive the redirect.
- **Unverified:** whether individual clicks are still *recorded* after the
  settings change.

**Decision (owner, 2026-12-16):** accept Brevo's link rewriting in
principle (option (a)). Before activation, two things must be done:

1. **Security review of the preferences token in rewritten links.** Facts
   so far:
   - Brevo already stores the token (`LP_PREF_TOKEN`) as our processor.
     The redirect adds Brevo's redirect service as one more place the full
     URL passes through.
   - The token can only view or change newsletter preferences, or
     unsubscribe.
   - The page reads the token from the fragment, then removes it from the
     address bar (`newsletter-preferences.tsx`).
   - Every change is a `POST` from the page, so a mail scanner that
     follows the link can't change anything. A scanner that runs scripts
     can at most view the masked email address and season.
   - Still to settle: Brevo's retention of redirect logs; whether the
     preferences page should ask for confirmation before unsubscribing;
     token rotation after use.
2. **Confirm the tracking behavior:** whether clicks are recorded per
   contact under the consent settings, and with what retention. Use the
   campaign report after the deliverability test (§4); no extra send.

No further testing or architecture changes for now. Option (b) stays as
the fallback if the review finds the exposure unacceptable.

The DOI email is transactional; its link is Brevo's own, so tracking it
exposes nothing new.

## 3. Gate 4: Brevo IP restrictions

### Compatibility with our architecture (checked 2026-12-16)

- **Who calls Brevo.** Only the Worker does. `src/lib/newsletter/provider.ts`
  is used by the Next.js routes in the Worker and by the reconcile route.
  Convex never calls Brevo.
- **Where the calls land.** `api.brevo.com` is behind Cloudflare. It resolves
  to `141.101.90.104–107` and `2a06:98c1:3200::90:80–83`, both Cloudflare
  ranges.
- **What Brevo sees.** We ran a throwaway probe Worker (`wrangler dev
  --remote`, Melbourne edge, nothing deployed, no Brevo call). Over 45
  requests it fetched a Cloudflare-proxied trace page, AWS `checkip` and
  `api64.ipify.org`. Every one of them saw the same source address,
  `2a06:98c0:3600::103`, which sits inside Cloudflare's published
  `2a06:98c0::/29`.
- **That address isn't ours.** It's the address Cloudflare uses for
  subrequests from *all* Workers, so any Cloudflare customer's Worker
  presents it. Cloudflare doesn't document it as stable: its egress design
  lets addresses move "on demand".
- **Unverified.** We haven't checked that a *deployed* Worker, at other
  Cloudflare locations, uses the same address. The best evidence is
  already in Brevo: the staging test on 2026-12-10 ran with blocking at the
  default, so *Security → Authorised IPs* lists the addresses the staging
  Worker actually used.
- **Brevo's rules.**
  - It authorises IPs automatically during a learning phase. An IPv4
    address is widened to its /24.
  - Manual entries can be IPv4 or IPv6, single addresses or CIDR ranges.
  - The authorised list is shared by API keys and SMTP keys.

### What this means

IP blocking is **compatible** with our architecture, but it adds **little
security**:

- Calls are likely to succeed, because the Worker appears to use one stable
  address.
- Someone holding a leaked key could still use it by running their own
  Worker on a free Cloudflare account.
- Blocking does still stop a leaked key used from anywhere outside
  Cloudflare, which is the common case: a script, a laptop, a scanner.

| Option | Security | Operations | Cost |
|---|---|---|---|
| A. Keep blocking on; approve new IPs by hand | Stops use outside Cloudflare | If Cloudflare changes the address, calls fail until approved. Signups and opt-outs are recorded and retried, and Brevo emails the owner | None |
| B. Keep blocking on, with the Worker address authorised (`2a06:98c0:3600::103`, or `2a06:98c0::/29`) | Same as A | Same as A, but the expected address is authorised in advance. Anything else still triggers Brevo's email | None |
| C. Turn off blocking for API keys | Relies on key secrecy alone | Reliable | None |
| D. Dedicated egress IPs | Strong | Reliable, but Cloudflare's docs don't clearly cover Workers calling third-party APIs | Paid add-on; disproportionate |

**Recommendation: B.**

- It keeps the 2026-12-10 setting (blocking at the default), so no Brevo
  security setting changes. The only change is one authorised address.
- The existing retry and recording handle a surprise block without losing
  anything.
- The 5-day unsubscribe duty leaves days of margin for the owner to approve
  a new address from Brevo's email.

Controls, whichever option is chosen:
- a production-only key, held only as a Worker secret;
- least-privilege scopes if Brevo offers them;
- rotation every 6 months, and at once on any suspicion;
- Brevo security notifications on;
- two-factor authentication confirmed on the account.

### Owner check and configuration (2026-12-16)

- **Before:** API and SMTP IP blocking were both **deactivated**. That
  differs from `NEWSLETTER.md` §5.3, which records them as left at the
  default on 2026-12-10.
- **Authorised automatically:** two addresses.
  - `14.202.119.169` (TPG Telecom): an Australian consumer ISP, so
    probably the owner's own connection, used when running the setup
    script.
  - `2a06:98c0:3600::103` (Cloudflare): exactly the Worker egress address
    measured above.
- **Changed by the owner:** API-key IP blocking is now **on**, under option
  B. SMTP blocking is unchanged (off; we don't use SMTP). Both authorised
  addresses are kept.
- **Residual notes:**
  - A residential ISP address can be reassigned to another customer later.
    The key is still needed, so the exposure is small; review the entry
    before activation.
  - Brevo widens automatic IPv4 authorisations to the /24. Check whether
    the entry covers `14.202.119.0/24`.
  - The staging Worker has no reconcile token and makes no Brevo calls,
    so turning blocking on affects nothing running today.

**Confirm in the deliverability test (§4).** The production Worker's first
Brevo calls must succeed with no "unknown IP" email. If the address turns
out to be unstable (more than one unexpected block in the first month),
move to C. That move needs the owner's approval.

## 4. Deliverability test plan

After the gates and before activation (**approval**), on staging with a
temporary test key and the allow-list extended to owner-controlled
addresses only:

| Mailbox | DOI email | Campaign test send |
|---|---|---|
| Gmail (personal) | delivered / inbox / spam | same |
| Outlook.com | | |
| Yahoo | | |
| iCloud | | |
| Google Workspace (`hey+lp-test`) | | |

Record delivery and placement, plus SPF, DKIM and DMARC results from each
message's headers. If DOI emails land in spam:
- check Workspace DKIM;
- check the From name and subject;
- avoid link shorteners and image-only content;
- re-test.

## 5. Sender identity and footer (every campaign)

- **From:** "Look Palette" `<hey@lookpalette.com>`; replies go to the same
  address.
- **Footer** (Brevo template):
  - "You're receiving this because you subscribed to the Look Palette
    newsletter and confirmed your email address."
  - "Look Palette, operated by a sole trader in Victoria, Australia
    (ABN 38 181 104 715)", matching Privacy Policy §1, plus a postal
    address.
  - Links: Manage preferences, Unsubscribe (`{{ unsubscribe }}`), Privacy
    Policy.
- **Postal address: not resolved by an Australian PO box.**
  - CAN-SPAM requires a "valid physical postal address" in every
    commercial email. The rule defines one as the sender's current street
    address, a post office box the sender has accurately registered with
    the **US Postal Service**, or a private mailbox at a USPS-registered
    commercial mail receiving agency (16 CFR 316.2(p)).
  - An Australia Post PO box is none of these. A foreign *street* address
    appears to fit "current street address", but no FTC guidance on
    foreign senders was found.
  - The Spam Act (Australia) needs accurate sender identification and
    contact details, not a postal address as such.
  - Options:
    - a business street address the owner can lawfully use: a home address
      fits the rule but publishes where the owner lives;
    - a US private mailbox at a commercial mail receiving agency, which
      fits the rule but has a cost and needs USPS Form 1583;
    - an Australian PO box, if professional review confirms it's enough.
  - This is a question for professional review (O11). It is an activation
    requirement, not resolved. The owner has deferred choosing an address
    until that review (2026-12-16).
- **Unsubscribe:** Brevo's link plus the preferences page. The Spam Act
  requires honouring an opt-out within 5 working days (CAN-SPAM: 10
  business days). Ours apply immediately, and the pre-send gate catches any
  that haven't reached Brevo yet.

## 6. Sending workflow

### Monthly cycle

| When | Step | Who |
|---|---|---|
| Week 1 | Pick the theme. It usually links to that month's capsule and new articles (`EDITORIAL.md`) | Owner + AI-assisted draft |
| Week 2 | Draft the issue as `src/lib/newsletter/issues/<YYYY-MM>.ts` in a PR. Tests check every edition, links and spelling | AI-assisted draft |
| Week 2 | Editorial review in the PR. Every linked article must be published before sending | Owner |
| Week 3 | `npm run newsletter:render -- <YYYY-MM>`. Paste `.newsletter/<YYYY-MM>.html` into the campaign as its complete HTML (Brevo's code editor). It refuses links to unpublished articles, and a footer without a postal address | Operator |
| Week 3 | Test send to `hey@lookpalette.com`. Check every season's edition with Brevo's preview (the 13 editions were exact on staging, test 8) | Operator + owner |
| Send day | Pre-send gate (below), then schedule or send to the **segment** | Operator, owner approval for each campaign |
| Send +2 days | Review bounces, complaints and unsubscribes in Brevo. Confirm unsubscribes reached Convex | Operator |
| Quarterly | With the content review: list health, complaint rate, DMARC reports | Owner |

### Email design (`src/lib/newsletter/email.ts`)

**Issue 1 (January 2027) approved editorially and visually by the owner,
2026-12-16, subject to the final sending requirements.**
- **Retained:** "The Look Palette Edit" name, the dark header, the
  personalized palette strip, individual swatches and the current layout.
- **No further general design refinements.**
- **Still needed before sending:**
  - the postal address;
  - the preferences-token security review;
  - verification of tracking behavior;
  - the link to the unpublished article (publish it or change the link);
  - the remaining activation requirements (`T16-COMPLETION-REPORT.md`
    §4).
- **T17:** check the real rendering in Gmail, Outlook, Yahoo and iCloud,
  on mobile and in dark mode where practical. Send only to owner-controlled
  addresses, and only with approval.

- **Branding:** the site's colors and type, with no web fonts loaded. A dark
  header carries the wordmark and the newsletter name, "The Look Palette
  Edit".
- **Each season's edition:**
  - a strip of that season's best colors;
  - named swatches for the colors in the advice. Each must come from that
    season's guide data, under its guide name (tested).
  - a dark button linking to the season's guide.
- **Footer:** the details in §5.
- **Email-friendly by design:**
  - Tables and inline styles only.
  - Swatches are HTML cells, so the email loads no images, fonts or
    stylesheets.
  - Nothing is loaded from another server, apart from anything Brevo adds
    under its tracking settings.

### Pre-send gate (every campaign)

Automated: `NEWSLETTER_RECONCILE_TOKEN=… node
scripts/newsletter-presend.mjs https://lookpalette.com <contacts on the
production list>`.
- It runs the existing reconcile endpoint until every contact has been
  re-read from Brevo (25 per run) and opt-outs pushed.
- A final run must find no pending opt-outs and no failures.
- It sends nothing. Exit code 1 means do not send.

Manual:
- [ ] Recipient is the **segment** "production list and `LP_CONSENT` =
      confirmed". Never the list alone, never `LP TEST`
- [ ] Segment definition unchanged since last review; no `LP_*`
      attributes edited by hand
- [ ] Email rendered by `newsletter:render` from the merged issue
- [ ] Footer: sender identity, postal address, unsubscribe, preferences
- [ ] Subject and preheader match the issue file
- [ ] No product, shop or affiliate content (ShoppingBlock is still `never`)
- [ ] Owner approval for this campaign recorded in the PR or by email

## 7. Waitlist: fresh opt-in proposal

**Facts:**
- 188 production waitlist records (as at T13).
- They consented to one shopping-launch announcement.
- The published Privacy Policy (§3.1) says joining "does **not** sign you
  up for a newsletter… you would need to sign up for it separately".

**Constraints:**
- **Spam Act:** commercial emails need consent. ACMA's guidance is that an
  email asking for consent is itself a commercial message, so we can't
  email the waitlist just to invite them.
- **Our own promise:** there is one announcement, and nothing else.

**Options:**

| Option | Compliant? | Notes |
|---|---|---|
| 1. A separate invitation email to the waitlist now | **No** (likely) | An email seeking consent is commercial; outside the stated purpose; contradicts the policy |
| 2. A short newsletter invitation inside the shopping-launch announcement | Likely, subject to legal review | The announcement is the one email they asked for; a single link to `/newsletter` (double opt-in) is incidental to it. No automatic subscription. The announcement keeps its own unsubscribe |
| 3. No email; on-site invitation only | Yes | Newsletter signups on guides and results (already built) reach the same people when they visit |

**Recommendation: 3 now, and 2 when shopping launches (T17).**
- The announcement leads with shopping. The newsletter gets one short line
  and a link: "Want monthly color notes for your season? Sign up for the
  newsletter. You'll need to confirm your email."
- Nobody is added from the waitlist, and waitlist records never enter
  `subscribers`; an existing test asserts this.
- The invitation wording, and whether it fits the announcement's purpose,
  go to professional review with the other legal texts (O11).
- After the announcement, the waitlist is deleted on its existing schedule
  (90 days after the announcement, Privacy Policy §8).

Nothing is sent without approval of the announcement itself.

## 8. Sources (checked 2026-12-15; postal address 2026-12-16)

- 16 CFR 316.2(p), definition of "valid physical postal address":
  https://www.law.cornell.edu/cfr/text/16/316.2

- Brevo, *Why is the URL of my links different from what I have chosen?*
  https://help.brevo.com/hc/en-us/articles/209421325
- Brevo Community, *How do I disable email tracking in a Campaign?*
  https://community.brevo.com/t/how-do-i-disable-email-tracking-in-a-campaign/479
  and *No Way to Disable by Option tracking in Transactional E-Mail*
  https://community.brevo.com/t/no-way-to-disable-by-option-tracking-in-transactional-e-mail/201
  (user-generated; staff statement on Enterprise requests)
- Brevo, *Authorize and block IP addresses for API security*
  https://help.brevo.com/hc/en-us/articles/5740111683858 and *IP security*
  https://developers.brevo.com/docs/ip-security
- Cloudflare, *Dedicated egress IPs: use with other products*
  https://developers.cloudflare.com/smart-shield/configuration/dedicated-egress-ips/other-products/
  and *Cloudflare servers don't own IPs anymore*
  https://blog.cloudflare.com/cloudflare-servers-dont-own-ips-anymore/
- Brevo, *Data storage location*
  https://help.brevo.com/hc/en-us/articles/360001005510
- ACMA, *Avoid sending spam* https://www.acma.gov.au/avoid-sending-spam
  ("you cannot send an electronic message to ask for consent")
- FTC, *CAN-SPAM Act: A Compliance Guide for Business*
  https://www.ftc.gov/business-guidance/resources/can-spam-act-compliance-guide-business
- `legal-review/REGULATORY-RESEARCH.md` A6 (Spam Act), U3 (CAN-SPAM)

## 9. Owner decisions

Decided on 2026-12-16 (§0): gate 3 direction, gate 4 option B, waitlist,
privacy draft to professional review, activation off.

Still open, and carried into T17 (`T16-COMPLETION-REPORT.md` §4):
1. Gate 3: the preferences-token security review, and confirmation of
   click recording under the new consent settings (§2). Test sends are
   done.
2. Gate 4: option B is applied (2026-12-16). Still to do: verification
   from the deployed Worker in the deliverability test (§3, §4).
3. Postal address: deferred until professional review (§5).
4. The deliverability test (§4), with approval. It covers Outlook, Yahoo
   and iCloud, the DOI email, and the deployed-Worker check for gate 4.
   Gmail campaign delivery is already shown.
5. First issue: editorial review. A private rendered preview is in
   `look-palette-private/newsletter/2027-01-preview.html`, outside the
   repository.
6. Activation: a separate approval.

Done on 2026-12-16: the gate 3 test sends, the gate 4 configuration, and
Google Workspace DKIM.
