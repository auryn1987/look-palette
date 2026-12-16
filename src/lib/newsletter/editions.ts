import { type NewsletterSeason, newsletterSeasons } from "../../../convex/newsletterModel";
import { paletteDetails } from "@/lib/data/paletteDetails";
import type { SeasonSlug } from "@/lib/seasons";
import { emailStyles as css } from "./email-styles";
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
  /**
   * Colors named in the advice, shown as HTML swatches (no images). Each hex
   * must be one of that season's best colors or neutrals, and the name its
   * name in the guide data (tests/newsletter/issues.test.ts).
   */
  swatches?: { name: string; hex: string }[];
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

export function escapeHtml(value: string) {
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

function renderSwatches(swatches: { name: string; hex: string }[]) {
  const cell = ({ name, hex }: { name: string; hex: string }) =>
    `<td valign="top" width="25%" style="${css.swatchCell}"><div style="background-color:${escapeHtml(hex)};${css.swatchChip}">&nbsp;</div><div style="${css.swatchName}">${escapeHtml(name)}</div></td>`;
  // Rows of four, so names stay readable on a phone.
  const rows: string[] = [];
  for (let start = 0; start < swatches.length; start += 4) {
    const row = swatches.slice(start, start + 4).map(cell);
    while (row.length < 4) row.push(`<td width="25%" style="${css.swatchCell}">&nbsp;</td>`);
    rows.push(`<tr>${row.join("")}</tr>`);
  }
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${css.table}">${rows.join("")}</table>`;
}

function renderBlock(block: EditorialBlock, siteUrl: string, options: { button?: boolean } = {}) {
  const paragraphs = block.paragraphs.map((text) => `<p style="${css.paragraph}">${escapeHtml(text)}</p>`).join("\n");
  const swatches = block.swatches?.length ? `\n${renderSwatches(block.swatches)}` : "";
  let link = "";
  if (block.link) {
    const href = escapeHtml(new URL(block.link.path, siteUrl).toString());
    link = options.button
      ? `\n<table role="presentation" cellpadding="0" cellspacing="0" style="${css.buttonTable}"><tr><td bgcolor="${css.ink}" style="${css.buttonCell}"><a href="${href}" style="${css.button}">${escapeHtml(block.link.label)}</a></td></tr></table>`
      : `\n<p style="${css.paragraph}"><a href="${href}" style="${css.link}">${escapeHtml(block.link.label)}</a></p>`;
  }
  return `<h2 style="${css.heading}">${escapeHtml(block.heading)}</h2>\n${paragraphs}${swatches}${link}`;
}

/** The season's best colors as a thin strip of HTML cells. */
export function renderPaletteStrip(season: SeasonSlug) {
  const { name, bestColors } = paletteDetails[season];
  const cells = bestColors.map((hex) => `<td height="14" bgcolor="${hex}" style="background-color:${hex};${css.stripCell}">&nbsp;</td>`).join("");
  return `<p style="${css.eyebrow}">Your palette: ${escapeHtml(name)}</p>\n<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${css.strip}"><tr>${cells}</tr></table>`;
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
    const body = issue.editions[season].map((block) => renderBlock(block, siteUrl, { button: true })).join("\n");
    return `{% ${tag} ${attribute} == "${season}" %}\n${renderPaletteStrip(season)}\n${body}`;
  });
  const fallback = issue.editions.unknown.map((block) => renderBlock(block, siteUrl, { button: true })).join("\n");
  return [...seasonal, `{% else %}\n${fallback}`, "{% endif %}"].join("\n");
}

/**
 * The issue's body: intro, the seasonal section, outro. `renderIssueEmail`
 * (email.ts) wraps it in the header and footer.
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
