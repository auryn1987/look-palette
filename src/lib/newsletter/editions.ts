import { type NewsletterSeason, newsletterSeasons } from "../../../convex/newsletterModel";
import { providerAttributes } from "./provider";

/**
 * Seasonal newsletter issues: ONE campaign with one shared design, sent once
 * to the whole list by the email provider. Each recipient sees the shared
 * sections plus the edition for the `SEASON` attribute on their contact
 * (12 seasons, or "unknown"). Look Palette does not deliver email itself;
 * this module only prepares content for the provider's conditional blocks.
 */

export const editionKeys = [...newsletterSeasons, "unknown"] as const satisfies readonly NewsletterSeason[];

export interface EditorialBlock {
  kind: "editorial";
  heading: string;
  /** Plain paragraphs. Escaped when rendered. */
  paragraphs: string[];
  /** Same-site link, e.g. a palette guide or article path. */
  link?: { label: string; path: `/${string}` };
}

/**
 * Curated product recommendations. Reserved: not allowed until Channel3's
 * written permissions are resolved (docs/CHANNEL3-READINESS.md). The type is
 * `never`, so no issue can contain one yet.
 */
export type ShoppingBlock = never;

export type IssueBlock = EditorialBlock | ShoppingBlock;

export interface NewsletterIssue {
  /** e.g. "2027-01". */
  issueId: string;
  subject: string;
  preheader: string;
  /** Shown to everyone, before the seasonal section. */
  intro: EditorialBlock;
  /** One edition per season, plus "unknown" for people still finding theirs. */
  editions: Record<NewsletterSeason, IssueBlock[]>;
  /** Shown to everyone, after the seasonal section. */
  outro?: EditorialBlock;
}

export function missingEditions(issue: NewsletterIssue) {
  return editionKeys.filter((key) => !issue.editions[key] || issue.editions[key].length === 0);
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;")
    // Never let content open template tags of its own.
    .replaceAll("{", "&#123;")
    .replaceAll("}", "&#125;");
}

function renderBlock(block: EditorialBlock, siteUrl: string) {
  const paragraphs = block.paragraphs.map((text) => `<p>${escapeHtml(text)}</p>`).join("\n");
  const link = block.link
    ? `\n<p><a href="${escapeHtml(new URL(block.link.path, siteUrl).toString())}">${escapeHtml(block.link.label)}</a></p>`
    : "";
  return `<h2>${escapeHtml(block.heading)}</h2>\n${paragraphs}${link}`;
}

/**
 * The seasonal section as one HTML fragment for the provider's template, using
 * Brevo template-language conditions on the contact's season attribute. Any
 * contact without a recognised season gets the "unknown" edition.
 */
export function renderSeasonalSection(issue: NewsletterIssue, siteUrl = "https://lookpalette.com") {
  const missing = missingEditions(issue);
  if (missing.length > 0) throw new Error(`Issue ${issue.issueId} is missing editions: ${missing.join(", ")}`);

  const attribute = `contact.${providerAttributes.season}`;
  const seasonal = newsletterSeasons.map((season, index) => {
    const tag = index === 0 ? "if" : "elif";
    const body = issue.editions[season].map((block) => renderBlock(block, siteUrl)).join("\n");
    return `{% ${tag} ${attribute} == "${season}" %}\n${body}`;
  });
  const fallback = issue.editions.unknown.map((block) => renderBlock(block, siteUrl)).join("\n");
  return [...seasonal, `{% else %}\n${fallback}`, "{% endif %}"].join("\n");
}

/**
 * The issue's whole body for the campaign template: intro, the seasonal
 * section, outro. The template itself supplies the header and the footer
 * (sender details, postal address, unsubscribe and preferences links).
 */
export function renderIssueBody(issue: NewsletterIssue, siteUrl = "https://lookpalette.com") {
  return [
    renderBlock(issue.intro, siteUrl),
    renderSeasonalSection(issue, siteUrl),
    ...(issue.outro ? [renderBlock(issue.outro, siteUrl)] : []),
  ].join("\n");
}

/** Every same-site path the issue links to. */
export function issueLinks(issue: NewsletterIssue) {
  const blocks = [issue.intro, ...Object.values(issue.editions).flat(), ...(issue.outro ? [issue.outro] : [])];
  return [...new Set(blocks.flatMap((block) => (block.link ? [block.link.path] : [])))];
}
