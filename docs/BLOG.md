# Blog

Articles live in the repository as Markdown, one file per article in
`content/blog/`. There is no CMS, database, API or admin screen: editing an
article is a pull request. A production release publishes it, or schedules it
for a later date.

## Adding an article

1. Create `content/blog/<slug>.md`. The file name is the URL
   (`/blog/<slug>`): lowercase words joined by hyphens. It never changes after
   publication.
2. Start it with frontmatter:

   ```md
   ---
   title: "How Seasonal Color Analysis Works: A Beginner's Guide"
   description: "One or two sentences, 50–170 characters. Used as the meta description and card summary."
   status: draft
   author: look-palette-team
   category: Color basics
   palettes: [soft-summer, soft-autumn]
   related: [another-article-slug]
   coverImage: /images/blog/<file>.avif
   coverAlt: What the image shows, for screen readers.
   ---
   ```

   | Field | Required | Notes |
   | --- | --- | --- |
   | `title` | yes | 10–110 characters. The page `<h1>` and `<title>`. |
   | `description` | yes | 50–170 characters. Meta description, Open Graph and cards. |
   | `status` | yes | `draft` or `published`. |
   | `publishedAt` | when published | `YYYY-MM-DD`, the real publication date. A future date schedules the article. Never backdate it. |
   | `updatedAt` | no | `YYYY-MM-DD`, for a meaningful revision. On or after `publishedAt`. |
   | `author` | yes | A key of `blogAuthors` in `src/lib/blog/schema.ts`. |
   | `category` | yes | One of `blogCategories` in the same file. |
   | `palettes` | no | Season slugs. Shown as links to those palette guides after the article, and as the card's swatches when there is no cover image. |
   | `related` | no | Slugs of articles to suggest first. Others in the same category fill the rest. |
   | `coverImage`, `coverAlt` | no, together | An image in `public/images/blog/`. |
   | `capsule` | Capsules only | `[Piece: #rrggbb, ...]`, 4–16 pieces. The article needs exactly one season in `palettes`, and every color must be one of that season's best colors or neutrals, or the build fails (an editorial consistency safeguard, not a claim that only exact palette colors suit the season; see `EDITORIAL.md`). Shown as a labelled swatch grid after the article. Editorial only: no products or retailer links. |

   Lines starting with `#` in the frontmatter are comments.

3. Write the body in the supported Markdown (below). Link to the palette
   guides (`/palettes/<season>`), the self-assessment
   (`/tools/seasonal-color-analysis`) and the color picker
   (`/tools/color-picker`) where they help the reader.
4. Run `npm test`. Any invalid field, unsupported Markdown, broken internal
   link, link to `/shop` or banned claim (see `tests/public-content.test.ts`)
   fails the tests and the build.

### Supported Markdown

Deliberately small, so text can never become HTML or script
(`src/lib/blog/markdown.ts`):

- `## Heading` and `### Heading`. The title is the only `<h1>`; don't skip
  levels.
- Paragraphs separated by a blank line.
- `- item` and `1. item` lists, one level deep.
- `> quote`.
- `**bold**`, `*italic*`, `[text](/path)`, `[text](#heading-id)` and
  `[text](https://…)`.
- `\*` for a literal asterisk (likewise `\[`, `\]`).

Raw HTML, images in the body, tables, code and deeper headings are rejected.

## Drafts and publishing

- **Draft** articles are rendered only outside production: locally and on
  Cloudflare staging, with a "Draft" badge, a review notice and
  `noindex, nofollow`. Production doesn't render, list or link them, and
  their URLs return 404. (Their Markdown is still compiled into the Worker's
  server code, which is never served.) Drafts are never in the sitemap.
- **Scheduling**: set `status: published` and `publishedAt` to the date it
  should go live, today or later. Review on staging, merge, then run the
  production release once. The article appears by itself at 00:00 UTC on its
  date (10:00 or 11:00 in Melbourne): page, blog index, related reading and
  sitemap. Many articles can be scheduled in one pull request.
- Until then a scheduled article is treated like a draft: a "Scheduled" badge
  on staging, 404 in production.
- **Changing a date** before it arrives needs a pull request and a release. If
  the first release comes after an article's date, correct the date first.
- An article may link only to articles that are live by its own date; the
  tests check this.
- The blog, the palette guides and the sitemap render per request
  (`force-dynamic`), because the date is checked on each visit.
- Until at least one article is published, production `/blog` shows an empty
  state, is `noindex`, isn't in the sitemap and isn't linked from the footer.
  The footer links the blog wherever it has articles to show.

## SEO

Each article gets:

- a unique `<title>` ("Title | Look Palette") and meta description;
- a canonical URL on `https://lookpalette.com`, also on staging;
- Open Graph `article` tags (published and modified times only when known,
  the cover image, or the site's default share image) and a Twitter card;
- visible breadcrumbs and `BreadcrumbList` structured data;
- `BlogPosting` structured data with only fields we know: headline,
  description, URL, section, language, author, publisher, image (if any) and
  dates (published articles only). `src/lib/blog/structured-data.ts`.

Published articles and `/blog` are added to `/sitemap.xml` automatically.

Across the site (T16.2):

- **Share images:** pages without their own get Open Graph and Twitter
  defaults from the root layout, with `/og/hero-spring-clear.jpg`. Palette
  guides use a JPEG of their own artwork from `public/og/` (1200×630;
  social crawlers handle AVIF poorly). If guide artwork changes, re-export
  its JPEG with `sharp` (`resize(1200, 630, { fit: "cover" })`, quality 80).
- **Canonical URLs:** every indexable page sets its own, through
  `pageMetadata()` in `src/lib/page-metadata.ts`. Use it for new pages.
  Placeholder pages (sign-in, sign-up, dashboard) are `noindex`.
- **Structured data:** the homepage has `WebSite` and `Organization`. Pass
  `path` to `PageHeader` or `Breadcrumbs` to publish the visible breadcrumbs
  as `BreadcrumbList`.
- **Guides** have a canonical URL, `BreadcrumbList` structured data and a
  "Related reading" list of up to three articles whose `palettes` include
  the season, the most specific first. List a season in `palettes` only
  when the article really discusses it.
- **Sitemap dates** come from `src/lib/content-dates.ts`: update a page's
  date in the same PR as a real content change, never for code-only
  changes. A guide's date also moves when an article about its season is
  published.

## robots.txt

`src/app/robots.ts` serves:

```
User-Agent: *
Allow: /
Disallow: /api/
Disallow: /shop

Sitemap: https://lookpalette.com/sitemap.xml
```

Before this change the app had no `robots.txt`, and Cloudflare's edge
answered `/robots.txt` on both lookpalette.com and the staging workers.dev
host with its content-signals policy text (comments only, no rules and no
`Sitemap:` line). That text is not in this repository; the cutover runbook
recorded the zone's managed `robots.txt` as off, so it is Cloudflare's
fallback for a site without its own file.

Verified on staging (2026-12-08, version `f939a09d`): with this file deployed,
`/robots.txt` returns exactly the text above, with no Cloudflare text added.
Production runs on the lookpalette.com zone, whose bot settings could not be
read with the deploy token, so confirm it after the release (the smoke test
also fails if the `Sitemap:` line is missing):

```sh
curl -s https://lookpalette.com/robots.txt | grep -i '^sitemap:'
```

## Articles

| Article | Status | Notes |
| --- | --- | --- |
| `how-seasonal-color-analysis-works` | published | Written for T12 and approved by the owner with ten corrections (sister seasons, assessment details, alternative season names, terminology, contrast, qualified claims). `publishedAt` is set to the production release date. |
| `warm-vs-cool-undertones` | published | Written for T16. Reviewed and approved by the owner on 2026-12-28. |
| `soft-vs-clear-colors` | scheduled for 2027-01-04 | Written for T16. Reviewed and approved by the owner on 2026-12-28. |
| `similar-seasons-compared` | scheduled for 2027-01-04 | Written for T16. Reviewed and approved by the owner on 2026-12-28. |
| `how-to-shop-for-your-color-palette` | scheduled for 2027-01-11 | Written for T16. Reviewed and approved by the owner on 2026-12-28. |
| `capsule-wardrobe-color-palette` | scheduled for 2027-01-11 | Written for T16. Reviewed and approved by the owner on 2026-12-28. |
| `wearing-colors-outside-your-palette` | published | Written for T16. Reviewed and approved by the owner on 2026-12-28. |
| `soft-autumn-work-capsule` | scheduled for 2027-01-18 | Written for T16. Reviewed and approved by the owner on 2026-12-28. |

Two articles a week (owner decision, 2026-12-28). Articles that share a date
link to each other, so keep them together if a date changes.

### Archived

"The Psychology of Color in Fashion" (2025-10-25, "Look Palette Team") from
the original site was reviewed and archived, not published. It stated colour
psychology effects as established science without sources ("backed by
scientific research in psychology and neuroscience"), promised outcomes such
as "significantly boost your confidence", and mapped seasons to personality
traits. The original remains in `look-palette-main/src/routes/blog/` and in
git history. A sourced article on colour and mood would be new work.
