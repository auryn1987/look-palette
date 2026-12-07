# Blog

Articles live in the repository as Markdown, one file per article in
`content/blog/`. There is no CMS, database, API or admin screen: editing an
article is a pull request, and publishing is a production release.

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
   | `publishedAt` | when published | `YYYY-MM-DD`, the real publication date. Never guess it. |
   | `updatedAt` | no | `YYYY-MM-DD`, for a meaningful revision. On or after `publishedAt`. |
   | `author` | yes | A key of `blogAuthors` in `src/lib/blog/schema.ts`. |
   | `category` | yes | One of `blogCategories` in the same file. |
   | `palettes` | no | Season slugs. Shown as links to those palette guides after the article, and as the card's swatches when there is no cover image. |
   | `related` | no | Slugs of articles to suggest first. Others in the same category fill the rest. |
   | `coverImage`, `coverAlt` | no, together | An image in `public/images/blog/`. |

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
- **Publishing**: set `status: published` and `publishedAt`, review on
  staging, merge, then run the production release. Merging alone does not
  deploy (docs/DEPLOYMENT.md).
- Until at least one article is published, production `/blog` shows an empty
  state, is `noindex`, isn't in the sitemap and isn't linked from the footer.
  The footer links the blog wherever it has articles to show.

## SEO

Each article gets:

- a unique `<title>` ("Title | Look Palette") and meta description;
- a canonical URL on `https://lookpalette.com`, also on staging;
- Open Graph `article` tags (published and modified times only when known,
  the cover image if there is one) and a Twitter card;
- visible breadcrumbs and `BreadcrumbList` structured data;
- `BlogPosting` structured data with only fields we know: headline,
  description, URL, section, language, author, publisher, image (if any) and
  dates (published articles only). `src/lib/blog/structured-data.ts`.

Published articles and `/blog` are added to `/sitemap.xml` automatically.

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

## Editorial review (open)

| Article | Status | Notes |
| --- | --- | --- |
| `how-seasonal-color-analysis-works` | draft, new | Written for T12. Needs owner review and a publication date. |
| `the-psychology-of-color-in-fashion` | draft, from the original site | Title, description, date (2025-10-25) and author ("Look Palette Team") are as recorded in the original SvelteKit file; the body is unchanged. Before publishing, decide whether to revise or retire it: it says color psychology is "backed by scientific research in psychology and neuroscience" without citations, presents color–emotion associations (red commands attention, green promotes harmony, and so on) as fact, says the right colors "can significantly boost your confidence", and maps seasons to personality traits. These conflict with the site's no-unsupported-claims rule. |

Publication rights: both articles are Look Palette's own text. The original
article's authorship is recorded only as "Look Palette Team"; there is no
record of an individual author or of earlier publication outside lookpalette.com.
