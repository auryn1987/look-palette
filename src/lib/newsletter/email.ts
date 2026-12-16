import { escapeHtml, renderIssueBody, type NewsletterIssue } from "./editions";
import { emailStyles as css } from "./email-styles";

/** The recurring newsletter name, shown in the header. */
export const NEWSLETTER_NAME = "The Look Palette Edit";

/**
 * Footer details (NEWSLETTER-READINESS.md §5). The postal address is chosen
 * after professional review; until then the email can be previewed but not
 * rendered for sending.
 */
export const newsletterFooter = {
  reason: "You're receiving this because you subscribed to the Look Palette newsletter and confirmed your email address.",
  sender: "Look Palette, operated by a sole trader in Victoria, Australia (ABN 38 181 104 715)",
  postalAddress: null as string | null,
};

/** Brevo template placeholders, filled per contact when the campaign is sent. */
export const brevoPlaceholders = {
  unsubscribe: "{{ unsubscribe }}",
  preferences: "https://lookpalette.com/newsletter/preferences#t={{ contact.LP_PREF_TOKEN }}",
};

interface EmailOptions {
  siteUrl?: string;
  /** Shown instead of a missing postal address (previews only). */
  postalAddressPlaceholder?: string;
  links?: { unsubscribe: string; preferences: string };
}

function monthLabel(issueId: string) {
  const [year, month] = issueId.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, 1)).toLocaleDateString("en-US", { month: "long", year: "numeric", timeZone: "UTC" });
}

/**
 * The complete campaign HTML: header, body and footer, with inline styles
 * and table layout for email clients. No images, web fonts or tracking
 * pixels of our own. Throws without a postal address unless a preview
 * placeholder is given.
 */
export function renderIssueEmail(issue: NewsletterIssue, options: EmailOptions = {}) {
  const siteUrl = options.siteUrl ?? "https://lookpalette.com";
  const address = newsletterFooter.postalAddress ?? options.postalAddressPlaceholder;
  if (!address) throw new Error("The footer needs a postal address (NEWSLETTER-READINESS.md §5).");
  const links = options.links ?? brevoPlaceholders;
  const privacy = new URL("/privacy-policy", siteUrl).toString();

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(issue.subject)}</title>
</head>
<body style="${css.body}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(issue.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${css.cream}" style="${css.table}background-color:${css.cream};">
<tr><td align="center" style="padding:16px 8px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="${css.table}${css.container}">
<tr><td bgcolor="${css.ink}" style="${css.header}">
<p style="${css.wordmark}">Look Palette</p>
<p style="${css.headerEyebrow}">${escapeHtml(NEWSLETTER_NAME)} &middot; ${escapeHtml(monthLabel(issue.issueId))}</p>
</td></tr>
<tr><td style="${css.content}">
${renderIssueBody(issue, siteUrl)}
</td></tr>
<tr><td style="${css.divider}${css.footer}">
<p style="${css.footerParagraph}">${escapeHtml(newsletterFooter.reason)}</p>
<p style="${css.footerParagraph}">${escapeHtml(newsletterFooter.sender)}<br>${escapeHtml(address)}</p>
<p style="${css.footerParagraph}"><a href="${links.preferences}" style="${css.footerLink}">Manage preferences</a> &middot; <a href="${links.unsubscribe}" style="${css.footerLink}">Unsubscribe</a> &middot; <a href="${privacy}" style="${css.footerLink}">Privacy Policy</a></p>
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>
`;
}
