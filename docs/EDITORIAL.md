# Editorial workflow

How Look Palette articles and capsules go from idea to publication (T16.1).
The mechanics of the blog (frontmatter, Markdown, drafts, SEO) are in
`BLOG.md`; this document is about the editorial process.

## Targets (flexible, not quotas)

1–2 educational articles a week to start, a seasonal capsule each month,
a monthly newsletter (once activated), social posts repurposed from each
piece, and a quarterly content review. Useful content comes before volume.

## 1. Brief

Write a short brief, in the PR description, before drafting:

- **Reader question:** what the reader wants to know or do.
- **Search intent:** the phrases a reader might use; one main phrase.
- **Seasons:** which palettes it concerns (`palettes` frontmatter).
- **Existing content:** what we already say about it (articles, palette
  guides, FAQ), so the piece adds something rather than repeating it.
- **Internal links:** guides, the self-assessment, the color picker,
  related articles.
- **Claims needing sources:** anything beyond the seasonal framework itself.
- **Social snippets:** 2–3 short posts drawn from the piece (a key point, a
  palette visual, a link).

## 2. Draft (AI-assisted)

An AI assistant may research, outline and draft from the brief. The draft
is committed as `status: draft` in a pull request; it appears only on
staging (`BLOG.md`, "Drafts and publishing").

House style (owner direction, 2026-12-15): practical, approachable,
fashion-focused and informative; American English; short paragraphs; no
hype. Seasonal color analysis is a styling framework built on fuzzy,
subjective judgments: say "tends to", "often", "a useful starting point",
never "proven", "science-based" or "guaranteed". Readers are free to wear
what they like.

Avoid:

- **Long introductions.** Answer the reader's question in the first
  paragraph or two.
- **Generic advice** that would fit any style site. Use real examples:
  named palette colors (from the guides), garments, fabrics, outfits.
- **Absolute color rules** ("never wear black"). Say what tends to work
  and why.
- **Repetitive AI patterns:** stock openers and closers, "whether you're
  … or …", "it's not just X, it's Y", rule-of-three lists everywhere,
  "elevate", "unlock", "navigate", "game-changer", a summary that repeats
  the article.
- **SEO padding:** repeating the main phrase, keyword-stuffed headings,
  filler FAQs. Write for the reader; one clear title and description are
  enough.

Link internally where it helps the reader (a guide, a related article, a
tool), in the sentence where it's relevant.

## 3. Review checklist

The owner reviews on staging and corrects in the PR:

- [ ] Accurate, consistent with the palette guides and existing articles
- [ ] Claims qualified; sources for anything factual beyond the framework
- [ ] Adds something the site doesn't already say
- [ ] Internal links useful and working (tests check they exist)
- [ ] Title 10–110 and description 50–170 characters; one clear `<h1>`
- [ ] Images: alt text; AI-generated imagery disclosed where material
- [ ] No shop links before launch (tests enforce); no affiliate content
- [ ] Specific AI disclosure added if material (e.g. AI-assisted product
      assessments in a capsule)

## 4. Publish

Set `status: published` and `publishedAt` (the date it goes live;
a future date schedules it), merge, then run the production release
(`DEPLOYMENT.md`). Post the social
snippets after the article is live.

## 5. Capsules (monthly)

A capsule is an article in the Capsules category for one season, with a
`capsule` list of pieces in that season's palette colors (T16.3). Editorial
only in T16: no products or retailer links. Product-backed capsules arrive
with T17's production catalogue.

The build only accepts exact best colors and neutrals from the season's
guide. That is an editorial consistency safeguard for our first educational
capsules (owner decision, 2026-12-15), not a claim that only those exact
colors suit the season: real garments come in many nearby shades, and the
articles should say so where it helps.

## 6. Quarterly review

Each quarter: re-read published pieces for accuracy and outdated advice,
check external links, update `updatedAt` only for meaningful revisions, and
retire anything that no longer helps. Record the review in `HANDOVER.md`.

## 7. AI-assisted editorial policy

Internal standard: AI may assist with research, writing, imagery and
analysis (including colour assessments of products); a person reviews
everything before it is published and is responsible for it.

**Proposed public text** ("How we write", linked from the blog; needs owner
approval before publication):

> **How we write**
>
> Look Palette's articles and guides are written to give practical,
> useful advice about color. We use AI tools to help with research,
> writing, imagery and analysis, and every piece is reviewed and edited
> before we publish it. Where AI plays a material part in something
> specific, such as how products in a collection were assessed, we say so
> there.
>
> Seasonal color analysis works with judgments that are partly subjective:
> colors look different in different light, on different screens and to
> different people. We aim for guidance you can use, not certainty. If you
> spot something wrong, email hey@lookpalette.com.
