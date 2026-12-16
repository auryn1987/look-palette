# T16 Content, capsules and newsletter readiness: completion report

Date: 2026-12-16. Scope: `T16-PLAN.md` T16.1–T16.5 and T16.7. T16.6
(product-backed capsules) moved to T17.

**Status:** the technical milestone is complete. Nothing is published, the
newsletter is not activated, and no production setting has changed. The
open items in §3 are tasks for the owner and for professional review. All
T16 content is on staging for review (2026-12-16). None of them needs further development in T16.

## 1. Delivered

All merged to `main`; none deployed to production.

| Step | What exists | PR |
| --- | --- | --- |
| T16.1 Editorial workflow | House style (owner's direction 2026-12-15), sourcing rules, review checklist, quarterly review, AI-assisted editorial policy; proposed public "How we write" text (`EDITORIAL.md`) | #57, #58 |
| T16.4 First content batch | Six draft articles across Color basics and Styling; every color named comes from the guide data | #57, #58 |
| T16.3 Editorial capsules | `Capsules` category; `capsule` frontmatter validated against the season's palette (an editorial consistency safeguard, not a rule that only canonical colors suit); named swatches; draft Soft Autumn work capsule | #59 |
| T16.2 SEO and internal linking | Share images from the existing guide artwork; per-guide canonical, Open Graph and breadcrumb data; "Related reading" on guides; FAQ link to the explainer; sitemap dates based on content | #60 |
| T16.5 Newsletter readiness | Checklist review with evidence (`NEWSLETTER-READINESS.md`); first monthly issue (13 editions) with a renderer that refuses draft links; pre-send script (`scripts/newsletter-presend.mjs`); waitlist proposal; privacy draft (`legal-review/NEWSLETTER-PRIVACY-DRAFT.md`); gate 4 measured against the Worker's real egress | #61 |
| T16.7 Maintenance | Cadence and quarterly review in `EDITORIAL.md`. The planned external-link checker wasn't built: no article has an external link, so the manual quarterly check covers it | #57 |

## 2. Owner decisions (2026-12-15 and 2026-12-16)

- Merge #57–#61; articles and the capsule stay unpublished drafts.
- Guide artwork approved for social link previews.
- Capsule validation is a consistency safeguard; capsules aren't expanded
  for now.
- Newsletter (`NEWSLETTER-READINESS.md` §0):
  - click and open tracking off where Brevo supports it;
  - Brevo IP blocking kept, with the Worker address authorised (option
    B), subject to verification from the deployed Worker;
  - failed unsubscribe syncs must raise an immediate alert;
  - no dedicated egress IPs;
  - no separate invitation email to the waitlist; any invitation inside
    the shopping-launch announcement needs legal review;
  - the privacy draft is approved for professional review;
  - activation stays off.

## 3. Open, outside the technical milestone

| Item | Owner | Blocks |
| --- | --- | --- |
| Staging review of all T16 content together (six articles, capsule, SEO changes) | Deployed 2026-12-16 (`bbed923`); owner review | Publication |
| Editorial review and publication approval of each article and the capsule; approval of the "How we write" text | Owner | Publication |
| Gate 4: option B applied by the owner 2026-12-16 (API-key blocking on, Worker address authorised). Verification from the deployed Worker remains | Deliverability test at T17 | Newsletter activation (T17) |
| Gate 3: tracking settings and test sends done 2026-12-16 (rewriting accepted in principle). Token security review and confirmation of click recording remain | Review at T17 | Newsletter activation (T17) |
| Footer postal address (see `NEWSLETTER-READINESS.md` §5): deferred by the owner until professional review | Professional review, then owner | Newsletter activation (T17) |
| Issue 1: approved editorially and visually 2026-12-16 (#63; private preview `look-palette-private/newsletter/2027-01-preview.html`). Sending requirements remain (§4) | Owner | First send (T17) |
| Privacy draft and waitlist line | Professional review (O11) | Newsletter activation and the shopping-launch announcement (T17) |

## 4. Newsletter activation requirements moved to T17

These join the T17 launch checklist (`T15-COMPLETION-REPORT.md` §5, item
9). Activation stays a separate approval. `NEWSLETTER.md` §11 remains the
detailed checklist.

1. **Owner and review tasks above:** the postal address (after professional
   review). Google Workspace DKIM is
   confirmed (2026-12-16).
   **Gate 3 follow-ups:** the preferences-token security review and
   confirmation of click recording (`NEWSLETTER-READINESS.md` §2).
2. **Unsubscribe-sync alert** (approved 2026-12-16; not built). A failed
   opt-out push to Brevo must alert the owner immediately, through a
   channel that doesn't depend on Brevo.
   - Proposed design: the Worker's `scheduled()` handler reads the
     reconcile result. When opt-outs are still pending after a retry, it
     emails the owner's verified address through a Cloudflare `send_email`
     binding restricted to that one address.
   - Setting that up changes the Cloudflare account, so it needs approval.
   - The pre-send gate already refuses to send while any opt-out is
     pending. The alert covers the days between campaigns.
3. **Deliverability test** (`NEWSLETTER-READINESS.md` §4), including the
   gate 4 check: the deployed production Worker's first Brevo calls succeed
   with no "unknown IP" email.
4. **Production Brevo resources and secrets:** key, list, segment, DOI
   template, webhook. Then the production Cron Trigger and Convex
   settings (`NEWSLETTER.md` §11).
5. **Retention rules** proposed in the privacy draft: build after
   professional review.
6. **Publication of the Privacy Policy amendments**, with approval.
7. **First issue:** approved editorially and visually on 2026-12-16
   (#63), subject to the sending requirements. Its closing link points to
   a draft article, which must be published or the link replaced (the
   renderer refuses draft links). The sending render also refuses a footer
   without a postal address.
8. **Email client rendering:** check the real email in Gmail, Outlook,
   Yahoo and iCloud, on mobile and in dark mode where practical. Send only
   to owner-controlled addresses, and only with approval.
9. **Activation** (`newsletterLaunched = true`), then each campaign, as
   separate approvals.
