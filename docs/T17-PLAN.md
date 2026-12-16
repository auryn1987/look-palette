# T17 Final commercial readiness: plan

Status: **plan accepted 2026-12-16; development frozen until the owner
returns on Tuesday 2027-01-05** (§0). Builds on `T15-COMPLETION-REPORT.md`
and `T16-COMPLETION-REPORT.md`.

## 0. Development freeze (2026-12-16 to 2027-01-05)

- **Paused:** no T17 implementation, catalogue discovery, API experiments,
  paid services or production deployments.
- **Fresh inventory:** the catalogue is created in January from fresh
  inventory, so we don't curate products that may sell out over the
  holidays.
- **Deferred until the owner's return:**
  - the 20 December Vercel retirement review;
  - T14.6 step 5 (authentication enforcement on production Convex).
- **Decided:**
  - **D7:** keep the local development Channel3 key, stored only in the
    owner's gitignored `.env.local` (owner-only file permissions). No
    process is using it.
- **Open, to settle on return:** D1–D6 (§6). The first is D1, which
  T17.1 needs.
- **First steps on return:**
  1. Owner decisions D1–D6.
  2. Start the professional legal review (D6).
  3. T17.1, T17.2 and T17.4 in parallel.
  4. Then T17.3 catalogue creation with fresh inventory.

The outstanding owner tasks and launch requirements are in `HANDOVER.md`.

**Aim:** launch shopping as the primary commercial offering, with the
smallest set of changes that makes it safe, legal and maintainable.
Newsletter activation runs alongside it and never holds shopping back.

**Ground rules:**
- No design milestone, no matching research and no new infrastructure
  beyond what the steps below name.
- Claude implements. Codex does one focused, independent review once T17
  is substantially complete (T17.8).
- Production activation, legal publication, subscriber emails and any
  retention of provider data each need a separate approval.

## 1. T15 experiment cleanup: confirmed (2026-12-16)

| Check | Result |
| --- | --- |
| Staging Worker secrets | Only `CONVEX_PREVIEW_URL`, `CONVEX_SERVER_SECRET`, `RATE_LIMIT_KEY_SECRET`. The staging Channel3 key, access token, live-provider switch and curation set are deleted |
| Staging Channel3 key | Revoked by the owner in Channel3's dashboard |
| Development Convex | Env holds only `CONVEX_SERVER_SECRET` and `FORM_AUTH_REQUIRED`. The provider switch and limits are removed, and so are the guard rows. The real usage rows are kept as the audit trail |
| Production | Worker secrets and Convex env have no provider settings. `/shop` returns 404 on production and staging |
| Local safeguard | The LaunchAgent and its script are removed |
| Private files | Only the permitted evidence: candidate ids and categories, closeout record and logs |
| **Not a T15 temporary item** | The development Channel3 key in the owner's `.env.local`, documented for local discovery (`CHANNEL3-READINESS.md` §7). Kept for T17.3 (D7, decided). The private T15.2 review tool that had it loaded was stopped on 2026-12-16 |

## 2. What already exists (reviewed; reuse, don't rebuild)

| Capability | State |
| --- | --- |
| Shop pages: season, category and product; exact-colourway cards; empty and error states; disclosure next to offers; pagination; entry points (header, guides, results) | Built, preview only (#40, #52, #53) |
| Curation rules (approval needs a season, confirmed imagery and colour evidence; fail closed; append-only history) and the local curation tool, with a live mode | Built (#40, #41, #49) |
| Catalogue and curation stores: owned fields only; Convex tables `shopColourways`, `shopDecisions`, `shopCurationEvents` behind the server secret | Built and contract-tested. Not deployed to production. `STORABLE_PROVIDERS` allows only `fixtures` |
| Channel3 provider: free product detail for approved ids only; exact colourway check; timeouts; `Retry-After`; Workers transport | Built and validated live on staging (#45, #51) |
| Usage limits and kill switch: persistent daily and monthly counters, reserved before each call, failing closed | Built, validated (#46) |
| Offer policy: fresh per request, approved merchants only, new condition, in stock, HTTPS link on Channel3's buy domain | Built (#47). The merchant list is a code constant holding samples |
| Retailer links | Disabled everywhere until `linksEnabled` is set at launch (tested) |
| Operations runbook: controls, monitoring, incidents | Drafted (`SHOP-OPERATIONS.md`). Alerts not built |
| Hosting | Cloudflare Workers Paid, which permits commercial use. **The Vercel Pro prerequisite in `SHOP-ARCHITECTURE.md` §5.8 and §6 is obsolete** since the 2026-12-06 cutover |

**Production gaps found in review:**
- The shop runs only on preview builds (`access.ts`).
- Live data comes only from the temporary staging secret (`sources.ts`).
- Nothing reads the Convex catalogue in production.
- The curation tool's live mode is bound to development Convex.

These are the only real development gaps; everything else is configuration,
content, legal or operations.

## 3. Workstreams

### A. Catalogue creation and AI-assisted curation (T17.3)

- **Process:** the operating model the owner chose on 2026-12-15.
  - Discover candidates with paid search, within the monthly free credits,
    run offline by the curator.
  - Assess each colourway with AI assistance (Claude reviews the evidence
    and records reasons); the owner spot-checks.
  - Approve per season in the curation tool, writing to the production
    Convex catalogue (ids and decisions only).
- **Launch size (proposed, D3):** at least 12 approved colourways per
  season across at least 3 categories. Colourways can serve sister
  seasons, so this means roughly 120–180 colourways. Growth after launch
  is ongoing and monthly.
- **Cost:** search about 1 credit per query; 100–200 searches fit the
  1,000 free credits a month. Review uses free detail calls, which count
  toward the 10,000-a-day quota.
- **Merchant list:** decided during this work against `SHOP-MERCHANT-POLICY.md`
  (owner decision 2026-12-15). It's needed to show any offer.
- **Blocker:** yes. No catalogue means no shop.

### B. Channel3 permissions and commercial integration

The questions sent on 2026-12-05 are still unanswered. We sort them by
what launch actually needs:

| Question (`CHANNEL3-READINESS.md` §6) | Needed for launch? |
| --- | --- |
| Storing product ids and our own decisions | **Yes**, because the catalogue lives in Convex. The published caching guide allows ids "indefinitely", and decisions are ours. The colour-evidence fingerprint is a hash, not measurements. **D1:** rely on the published terms for ids and decisions (recommended), or wait for written confirmation |
| Derived colour data, image analysis (Q1, Q2) | No. We store neither |
| Showing provider-hosted images (Q3, Q4) | Display is permitted (Publisher Terms §8), and the owner accepts it in principle. Proceed on the published terms with the Privacy §4.4 disclosure. Keep asking for written confirmation; not a blocker unless the professional review says so |
| "Significant portion" (Q5) | No caching of titles or images; ids only. Not a blocker |
| Variant links land on the colourway (Q6) | Exact colourways were confirmed in the staging test. Spot-check landing pages during T17.3 |
| Spend controls (Q7) | **Yes** (T15 report §3.4). Production pages make only *free* detail calls, and search runs offline only. Mitigation: a production key that's never used for search; our hard limits; weekly dashboard checks; alerts (D). **D2:** accept this as the spend protection, or require written confirmation from Channel3 |
| Disclosure wording (Q9) | No. We use Channel3's published suggestion, adjusted to the owner's 2026-12-15 wording |
| Take rate (Q10) | No. Commercial information only |

**Commercial set-up (owner):**
- Channel3 payouts (Stripe), and the name the account is in (sole trader
  or VIA VENTURES; `OWNER-DECISIONS.md` B1).
- A production API key, held only as the production Worker secret.
- **Blocker:** yes for the key and payouts. Written answers aren't a
  blocker if D1 and D2 are accepted.

### C. Merchant approval and affiliate attribution

- **Attribution:** Channel3's buy links (`buy.trychannel3.com`) carry the
  attribution. We send no `x-user-id` and don't rewrite links. Links open
  with `rel="sponsored noopener"`. Nothing to build.
- **Remaining work:**
  - The approved merchant list moves from the code constant to data that
    sits beside the catalogue (T17.1), so a merchant can be removed without
    a code change.
  - Disclosure next to every offer (built) and a "How we earn money" page
    (drafted, needs legal publication).
  - Check one real purchase path end to end on staging; no purchase is
    needed, only the landing page.
- **Blocker:** the merchant list and disclosure, yes. Impact.com
  verification: no.

### D. Production configuration and usage alerts (T17.1, T17.2)

1. **Production shop data path** (T17.1, code):
   - The live mode reads the Convex catalogue and curation stores.
   - `STORABLE_PROVIDERS` gains `channel3`, after D1.
   - A production enable flag stays off by default, so the shop can be
     deployed dark and switched on separately.
   - The curation tool's live mode writes to a named deployment, with
     explicit confirmation for production.
   - Fix the stale Vercel references in `SHOP-ARCHITECTURE.md`.
2. **Owner alerts** (T17.2, code). One mechanism, also used by the
   newsletter's unsubscribe-sync alert:
   - The production Worker's scheduled run checks `providerUsage:status`.
   - It emails the owner at 80% and 100% of the daily and monthly limits,
     on a `Retry-After` pause, and on kill-switch changes.
   - Counts only. Sent through a Cloudflare email binding restricted to the
     owner's verified address.
   - **Feasibility check first** (the domain's mail runs on Google
     Workspace). Fallback, **D4:** Brevo transactional email to the owner.
     It suits shop alerts, but not the newsletter alert, which must not
     depend on Brevo.
3. **Configuration** (approval at launch):
   - the production Channel3 key;
   - Convex production: catalogue tables deployed, limits (defaults 8,000
     requests a day and 200 credits a month; **D5**), kill switch off until
     launch;
   - a Cron Trigger on the production Worker;
   - a Cloudflare rate-limit rule on `/shop/*`.
4. **Capacity note:** each season-page view makes one free detail call per
   approved colourway shown. At about 12 per page, the 10,000-a-day quota
   covers roughly 800 season views a day.
   - Enough for launch.
   - The alerts give warning.
   - Short request coalescing (≤ 60 s) or a higher Channel3 tier are
     optional later.
- **Blocker:** 1–3 yes. Coalescing: optional.

### E. Editorial review and publication

- **Owner:** review the six articles, the Soft Autumn capsule and the "How
  we write" text on staging. Approve each for publication.
- **Publishing:** set `status: published` and deploy to production. The
  production release also carries the T16 SEO work.
- **Blocker for shopping:** no. Strongly recommended before launch, because
  guides and articles are the entry points into the shop.

### F. Professional legal and privacy review

- **Package for review:**
  - Terms §2A and Privacy §4.4 (`SHOPPING-AMENDMENTS-DRAFT.md`);
  - the affiliate disclosure and "How we earn money" (revision 6);
  - the newsletter privacy draft;
  - the newsletter footer's postal address.
- **Afterwards:** finalise the texts, then a publication PR with approval.
- **Blocker:** yes for shopping: Terms §2A, Privacy §4.4 and the affiliate
  disclosure, published before activation. The newsletter texts block only
  the newsletter.

### G. Newsletter activation (parallel; never on the shopping path)

**Remaining** (`T16-COMPLETION-REPORT.md` §4):
- postal address;
- preferences-token review;
- tracking confirmation;
- the unsubscribe-sync alert (shares T17.2);
- the deliverability test, including the deployed-Worker check and the
  real rendering in Gmail, Outlook, Yahoo and iCloud;
- production Brevo set-up;
- retention rules;
- privacy publication;
- the issue 1 article link;
- activation.

**Launch-adjacent:** the one waitlist announcement at shopping launch.
- It's an email to real people, so it needs its own approval and the
  legal review of any newsletter line in it.
- It can follow launch day.

### H. Final independent review and launch validation (T17.8)

1. **Codex review** of the production shop path, alerts, configuration and
   legal placements.
2. **Staging rehearsal** with a production-like configuration:
   - a separate staging key and a small catalogue subset;
   - the access-controlled path, as in T15.4f;
   - kill switch, limits, alerts and rollback rehearsed.
3. **Production deploy with the shop dark**, then smoke checks.
4. **Switch on, with approval:** enable flag, `linksEnabled`, launch copy,
   sitemap and robots entries. Then verify on desktop and mobile, and
   monitor closely for the first week.

## 4. Launch blockers vs optional

**Blockers for shopping:**
1. Production shop data path and enable flag (T17.1).
2. Usage alerts (T17.2).
3. Launch catalogue and merchant list (T17.3).
4. Production Channel3 key and payouts.
5. D1 (id retention basis) and D2 (spend protection).
6. Legal: professional review and publication of Terms §2A, Privacy §4.4
   and the affiliate disclosure.
7. Launch copy replacing early-access wording; entry points switched on;
   `linksEnabled`.
8. Review and launch validation (T17.8).

**Optional or post-launch:**
- written Channel3 answers to Q1–Q5 and Q10;
- request coalescing or a higher Channel3 tier;
- Impact.com tag;
- consent-gated analytics (separate approval);
- product-backed capsules (T16.6);
- matcher improvements;
- newsletter activation and the waitlist announcement;
- article publication (recommended, not required).

## 5. Sequence

| Step | What | Type | Depends on |
| --- | --- | --- | --- |
| T17.1 | Production shop data path, enable flag, merchant data, curation tool target; doc fixes | PR | D1 |
| T17.2 | Owner alerts (shop usage; newsletter sync later) | PR, after the feasibility check | D4 |
| T17.3 | Launch catalogue: discovery, AI-assisted assessment, owner spot checks, merchant list | Operations | T17.1 on production Convex (approval), D3, D7 |
| T17.4 | Launch surface: copy, entry points on behind the flag, shop sitemap and robots, rate-limit rule | PR | — |
| T17.5 | Legal publication after professional review | PR, approval | Professional review |
| T17.6 | Editorial publication | PR, approval | Owner review |
| T17.7 | Newsletter activation work (parallel) | Several | Its own requirements |
| T17.8 | Codex review, staging rehearsal, dark deploy, switch-on | Review, operations | T17.1–T17.5 |

T17.1, T17.2 and T17.4 can run in parallel with the owner's and the
reviewers' work (B, E, F). The professional review is likely the longest
lead time, so it should start first.

## 6. Owner decisions

- **D1** Rely on Channel3's published terms to store product ids and our
  decisions (recommended), or wait for written answers.
- **D2** Accept production-key separation, free-only page calls, our
  limits and alerts as account spend protection, or require written
  confirmation.
- **D3** Launch catalogue size (proposed: at least 12 per season, at least
  3 categories).
- **D4** Alert channel fallback if the Cloudflare email binding isn't
  feasible: Brevo transactional for shop alerts.
- **D5** Production limits (daily requests, monthly credits).
- **D6** Start the professional legal review now, with the full package
  in F.
- **D7** *Decided 2026-12-16:* keep the local development key for
  discovery.
- Plus the account in whose name payouts are made (B1), and every
  activation and publication approval.

## 7. Out of scope

Design refinements, matching research, new infrastructure (CMS, admin
system, dedicated IPs), analytics activation, product-backed capsules,
newsletter sends without approval.
