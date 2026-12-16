import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { getArticles } from "@/lib/blog/articles";
import { readFileSync } from "node:fs";
import { paletteDetails } from "@/lib/data/paletteDetails";
import { issueLinks, missingEditions, renderIssueBody, type NewsletterIssue } from "@/lib/newsletter/editions";
import { renderIssueEmail } from "@/lib/newsletter/email";
import { issue as issue202701 } from "@/lib/newsletter/issues/2027-01";
import { seasonSlugs } from "@/lib/seasons";

/** Newsletter issues (docs/NEWSLETTER-READINESS.md, "Monthly workflow"). */
const issues: NewsletterIssue[] = [issue202701];

const pages = new Set(["/palettes", "/tools/seasonal-color-analysis", "/tools/color-picker", "/blog", "/faq"]);
const articles = new Map(getArticles({}).map((article) => [`/blog/${article.slug}`, article]));

/** Swatch names live in comments in the guide data: `'#c0635f', // Muted brick rose`. */
function guideColorNames() {
  const source = readFileSync(path.resolve(import.meta.dirname, "../../src/lib/data/paletteDetails.ts"), "utf8");
  const names = new Map<string, string>();
  for (const [, hex, name] of source.matchAll(/'(#[0-9a-fA-F]{6})',?\s*\/\/\s*([^\n]+)/g)) {
    // Several seasons share a hex; keep every name it has.
    const key = hex.toLowerCase();
    names.set(key, [names.get(key), name.trim()].filter(Boolean).join("|"));
  }
  return names;
}
const colorNames = guideColorNames();
const american = (text: string) => text.toLowerCase().replaceAll("grey", "gray");

describe.each(issues.map((item) => [item.issueId, item] as const))("newsletter issue %s", (_id, issue) => {
  it("has every edition, a subject and a preheader", () => {
    expect(missingEditions(issue)).toEqual([]);
    expect(issue.subject.length).toBeGreaterThan(10);
    expect(issue.subject.length).toBeLessThanOrEqual(70);
    expect(issue.preheader.length).toBeLessThanOrEqual(110);
  });

  it("links only to pages that exist, and never to the shop", () => {
    for (const link of issueLinks(issue)) {
      const known = pages.has(link) || articles.has(link) || seasonSlugs.some((slug) => link === `/palettes/${slug}`);
      expect(known, link).toBe(true);
    }
  });

  it("links each season's edition to its own guide", () => {
    for (const slug of seasonSlugs) {
      expect(issue.editions[slug].some((block) => block.link?.path === `/palettes/${slug}`), slug).toBe(true);
    }
  });

  it("renders the intro, the seasonal section and the outro in order", () => {
    const html = renderIssueBody(issue);
    const positions = [issue.intro.heading, "{% if contact.SEASON", "{% endif %}", issue.outro?.heading ?? "{% endif %}"]
      .map((marker) => html.indexOf(marker.replaceAll("'", "&#39;")));
    expect(positions.every((position) => position >= 0)).toBe(true);
    expect([...positions].sort((a, b) => a - b)).toEqual(positions);
  });

  it("shows only swatches from the season's guide, under their guide names", () => {
    for (const slug of seasonSlugs) {
      const { bestColors, bestNeutrals } = paletteDetails[slug];
      const allowed = new Set([...bestColors, ...bestNeutrals].map((hex) => hex.toLowerCase()));
      for (const swatch of issue.editions[slug].flatMap((block) => block.swatches ?? [])) {
        expect(allowed.has(swatch.hex.toLowerCase()), `${slug} ${swatch.hex}`).toBe(true);
        const names = (colorNames.get(swatch.hex.toLowerCase()) ?? "").split("|").map(american);
        expect(names.some((name) => name.startsWith(american(swatch.name))), `${slug} ${swatch.name}`).toBe(true);
      }
    }
  });

  it("uses American spelling", () => {
    expect(renderIssueEmail(issue, { postalAddressPlaceholder: "Address" }) + issue.subject).not.toMatch(/colour|grey|favourite|centre|trousers|jumper|jewellery|labelled/i);
  });
});

/**
 * `npm run newsletter:render -- <issueId>` writes the complete campaign HTML
 * to .newsletter/<issueId>.html for pasting into Brevo. It refuses an issue
 * that links to an unpublished article, or a footer without a postal address.
 */
describe("render for sending", () => {
  const id = process.env.NEWSLETTER_RENDER;
  it.runIf(Boolean(id))("writes the body of the requested issue", () => {
    const issue = issues.find((item) => item.issueId === id);
    expect(issue, `no issue "${id}"`).toBeDefined();
    const drafts = issueLinks(issue!).filter((link) => articles.get(link)?.status === "draft");
    expect(drafts, "links to unpublished articles").toEqual([]);
    const dir = path.resolve(import.meta.dirname, "../../.newsletter");
    mkdirSync(dir, { recursive: true });
    // Throws until the footer has a postal address.
    writeFileSync(path.join(dir, `${id}.html`), renderIssueEmail(issue!));
  });
});
