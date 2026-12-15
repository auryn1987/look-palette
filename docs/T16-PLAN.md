# T16 Content, capsules and newsletter readiness: implementation plan

Status: **approved** 2026-12-15 with the owner's decisions in §0. Each step is its own
small PR. No newsletter activation, analytics activation, legal
publication or production shopping without separate approval. No design or
matching research milestones.

## 0. Owner decisions (2026-12-15)

- **Cadence (flexible targets, not quotas):** 1–2 educational articles a
  week to start; a seasonal capsule collection monthly; a newsletter
  monthly; editorial content repurposed for social media; a quarterly
  content review.
- **AI-assisted editorial policy:** transparent use of AI-assisted research,
  writing, imagery and analysis, with editorial review. One concise general
  disclosure in the editorial policy, not a disclaimer on every article;
  specific disclosures where materially relevant (e.g. AI-generated
  imagery, AI-assisted product assessments).
- **Product philosophy:** seasonal colour analysis works with fuzzy,
  subjective data; the aim is useful practical guidance, not certainty.
- **Newsletter:** monthly; a compliant fresh opt-in proposal for waitlist
  members (never automatic subscription); evidence for the open checklist
  decisions before asking for approval; no activation.
- **Capsules:** editorial capsules in T16; live product-backed capsules move
  to T17 with the production catalogue.
- **Approach:** reuse existing infrastructure; proportionate PRs; produce
  useful content rather than tools to produce content.

## 1. What exists today (reviewed 2026-12-15)

| Area | Current implementation | Gap |
| --- | --- | --- |
| Blog | Markdown in `content/blog/`, strict schema (`src/lib/blog/schema.ts`), safe Markdown subset, drafts visible only on staging and local, publish = PR + production release (`docs/BLOG.md`). Per-article SEO: canonical, Open Graph, Twitter, `BlogPosting` and `BreadcrumbList` JSON-LD, sitemap entries. Tests block broken internal links, `/shop` links and banned claims. **One published article.** | Content volume; a repeatable editorial workflow; maintenance routine |
| Internal linking | Articles link to palette guides (`palettes` frontmatter → `PaletteLinks`) and related articles. | Nothing links back: guides, the FAQ and the homepage don't link to articles |
| Site SEO | `robots.ts`, sitemap, per-page titles and descriptions, `metadataBase`. | No site-wide Open Graph or Twitter defaults and no share images outside the blog; guide `lastModified` is a fixed 2026-08-28; guides have no structured data |
| Capsules | None. The newsletter reserves a `ShoppingBlock` type (`never`) until Channel3 permissions are resolved. | Everything |
| Newsletter | Complete T13 foundation, production-disabled (`newsletterLaunched = false`): Convex subscribers with double opt-in, Brevo provider, webhook, reconciliation, preferences page, seasonal editions (`src/lib/newsletter/editions.ts`), staging test done. | Launch checklist `docs/NEWSLETTER.md` §11: gates 3 (click tracking) and 4 (API IP restrictions) open; production Brevo resources, deliverability tests, Privacy Policy section, campaign pre-send procedure |
| Waitlist | `POST /api/subscribe` → Convex `waitlist` (single opt-in, shopping launch list). Kept separate from the newsletter; members are never added to it. | An invitation route that needs fresh opt-in |
| AI-assisted work | The published article was AI-drafted and owner-corrected; T15.4f product decisions were AI-assisted and entered in the curation tool. | Neither process is written down |

## 2. Principles

- **Reuse first.** Markdown articles stay the only content system: no CMS,
  database or admin screen. Capsules and newsletter issues reuse the
  article pipeline, palette data and the shop's catalogue.
- **People approve, AI assists.** AI may research, draft and pre-assess;
  the owner approves every published article, capsule and issue.
- **Accuracy over volume.** Claims are qualified (the framework isn't
  scientifically validated); banned-claim tests stay the safety net.
- **Gated by default.** Anything commercial or email-sending stays off in
  production until its own approval.

## 3. Steps

### T16.1 Editorial workflow (docs only)

`docs/EDITORIAL.md`: how an article goes from brief to publication.

- **Brief template:** reader question, search intent, target season(s),
  internal links to include, claims needing sources.
- **AI-assisted drafting:** the brief goes to an AI drafter; output is a
  `status: draft` PR. Drafts appear on staging only.
- **Review checklist:** accuracy and qualified claims, American English,
  internal links, palette references, alt text, title and description
  lengths. Owner corrections are made in the PR.
- **Publication:** set `publishedAt`, merge, production release.
- **Editorial policy and AI disclosure:** a short public "How we write"
  statement (general AI-assistance disclosure, editorial review, the
  practical-guidance philosophy), linked from the blog. Proposed as a draft
  for owner approval before publication, since it is a public statement.
  Specific disclosures are added inside an article only where material.
- **Social repurposing:** each brief lists 2–3 social snippets (a key point,
  a palette visual, a link). Written by hand from the article; no tooling.

Acceptance: an article can be produced end to end by following the
document alone.

### T16.2 SEO foundations and internal linking

Small changes to existing pages; no new infrastructure.

- **Site-wide metadata:** Open Graph and Twitter defaults in the root
  layout, plus a default share image.
- **Guide share images:** static JPEG or PNG exports of the existing guide
  artwork. Social crawlers handle AVIF poorly.
- **Accurate sitemap dates:** replace the fixed date with a per-page
  content date kept next to the data it describes. Not the build time,
  which would claim changes that didn't happen.
- **Guides → articles:** each palette guide gets "Related reading", listing
  published articles whose `palettes` include that season (the data already
  exists). The FAQ links to the relevant article.
- **Guide structured data:** `BreadcrumbList` only, reusing
  `src/lib/blog/structured-data.ts`.
- **Owner task:** verify Google Search Console and submit the sitemap.

Acceptance: layout audit unchanged; tests for metadata and links; smoke
still green.

### T16.3 Editorial seasonal capsules

A capsule is an article in a new category, **Capsules** ("A Soft Autumn
work capsule"), with an optional frontmatter list of pieces:

```md
capsule:
  - { piece: "Blazer", color: "#8a6f5a" }
  - { piece: "Knit", color: "#a3895f" }
```

- **Validation:** each colour must be a swatch in that season's palette
  (best colours or neutrals); anything else fails the build.
- **Rendering:** the list shows as a labelled swatch grid with the existing
  `SwatchGrid`, after the article.
- **No products:** no retailer links and no affiliate content in this
  step.
- **Newsletter reuse:** capsules become the natural seasonal content for
  newsletter editions (`EditorialBlock` linking to the article).

Acceptance: one draft capsule for one season reviewed on staging; schema
and render tests.

### T16.4 First content batch

Owner topics, adjusted against existing content (the published beginner's
guide already covers the four families, the 12 seasons, sister seasons and
a paragraph each on warmth, lightness and chroma; each palette guide
describes its season):

| # | Working title | Adjustment |
| --- | --- | --- |
| 1 | Similar Seasons Compared: How to Choose Between Neighboring Palettes | Reframed from "The 12 Seasonal Color Palettes Explained", which the beginner's guide and the palette guides already cover. Focuses on telling close seasons apart (e.g. Soft Summer vs Soft Autumn), linking to both guides |
| 2 | How to Shop for Your Seasonal Color Palette | General advice (lighting, swatches, why labels like "sage" vary); no shop links until launch |
| 3 | How to Build a Capsule Wardrobe Using Your Color Palette | The evergreen how-to that monthly capsules link to |
| 4 | Warm vs. Cool Undertones: How to Tell the Difference | Practical deep dive; links back to the beginner's guide instead of repeating it |
| 5 | Soft vs. Clear Colors: Understanding Saturation | Same |
| 6 | Can You Wear Colors Outside Your Seasonal Palette? | As proposed; reflects the practical-guidance philosophy |

Each is drafted as `status: draft` via T16.1 and published on owner
approval. Factual claims beyond the framework itself need sources.

### T16.5 Newsletter activation readiness (no activation)

Work through `docs/NEWSLETTER.md` §11 up to, but not including, activation:

1. **Gate 3** (click tracking): capture real `href`s in a test send and
   propose the decision.
2. **Gate 4** (Brevo IP restrictions vs Workers egress): review and
   propose.
3. **Deliverability:** tests to separate mailboxes, recorded per the
   checklist.
4. **Privacy Policy:** a newsletter section as a draft in
   `docs/legal-review/`, not published.
5. **First issue:** drafted with `editions.ts` (an intro plus 13 short
   editions, linking guides, articles and capsules).
6. **Pre-send procedure:** a small script that reports pending
   unsubscribes and runs a reconciliation pass before any send.
7. **Waitlist:** a compliant proposal (Spam Act, CAN-SPAM, the privacy
   policy's stated purpose for the list) for inviting waitlist members to
   the newsletter with fresh opt-in. Never automatic subscription. Nothing
   is sent without approval.

Monthly cadence from activation. Evidence for gates 3 and 4 is gathered
first, then presented for approval.

Production Brevo resources and secrets are created only after approval of
this step's results; activation (`newsletterLaunched = true`) and the first
campaign are separate approvals.

### T16.6 Product-backed capsules: moved to T17

Owner decision 2026-12-15: live implementation belongs to T17. The data
contract below is kept as T17's starting point.

A capsule may reference curated colourway ids (`capsule[].colourway`).

- **Rendering:** through the shop's catalogue, with the same rules: fresh
  offers per request, approval for that season, approved merchants,
  disclosure next to links.
- **Gating:** only where the shop is enabled.
- **Newsletter:** its `ShoppingBlock` stays `never` until Channel3's
  written permissions allow it.

Build only after T17 delivers the production catalogue. Until then this
step is a data contract only.

### T16.7 Sustainable publishing and maintenance

- **Cadence:** the flexible targets in §0.
- **Quarterly content review:** claims, external links, `updatedAt` on
  meaningful revisions, and retire anything outdated. Supported by a
  manual `npm run check:external-links` script; internal links are already
  tested.
- **AI-assisted product curation:** written down alongside T16.1 as the
  shared standard (evidence reviewed, reasons noted, owner spot checks).
  The production curation tooling itself is T17.

## 4. Order and dependencies

Content first: T16.1 with the first articles (T16.4), then T16.3 and
T16.2; T16.4 continues; T16.5 runs in parallel; T16.7 after T16.1. T16.6 is
in T17.

## 5. Owner decisions still needed

1. Approval of the public editorial policy text before publication (T16.1).
2. Newsletter gates 3 and 4, once evidence is gathered (T16.5).
3. Approval of the waitlist invitation proposal before anything is sent.
4. Publication of each article and capsule.

## 6. Out of scope

New CMS or database; comments or accounts; analytics activation; any
newsletter send; legal publication; production shopping; matcher work; a
redesign of existing pages.
