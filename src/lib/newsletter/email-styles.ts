/**
 * Inline styles for the newsletter email. Same colors and type as the site
 * (DESIGN.md foundations, src/app/globals.css). No web fonts are loaded:
 * clients without Inter or Oswald fall back to system fonts.
 */
const ink = "#191510";
const cream = "#faf6ef";
const paper = "#fffdf9";
const muted = "#5f564f";
const line = "#ddd2c5";
const accent = "#b34f24";
const sans = "Inter, -apple-system, 'Segoe UI', Helvetica, Arial, sans-serif";
const display = "Oswald, 'Arial Narrow', Arial, sans-serif";

export const emailStyles = {
  ink,
  cream,
  paper,
  line,
  sans,
  table: "border-collapse:collapse;",
  body: `margin:0;padding:0;background-color:${cream};`,
  container: `width:100%;max-width:600px;background-color:${paper};border:1px solid ${line};`,
  header: `background-color:${ink};padding:20px 24px;`,
  wordmark: `margin:0;font-family:${display};font-size:22px;line-height:28px;font-weight:600;letter-spacing:3px;text-transform:uppercase;color:${cream};`,
  headerEyebrow: `margin:4px 0 0;font-family:${sans};font-size:12px;line-height:18px;letter-spacing:1.5px;text-transform:uppercase;color:#d8cfc3;`,
  content: `padding:8px 24px 24px;font-family:${sans};color:${ink};`,
  heading: `margin:28px 0 8px;font-family:${sans};font-size:20px;line-height:28px;font-weight:600;color:${ink};`,
  paragraph: `margin:0 0 14px;font-family:${sans};font-size:16px;line-height:25px;color:${ink};`,
  link: `color:${accent};text-decoration:underline;`,
  eyebrow: `margin:28px 0 6px;font-family:${sans};font-size:12px;line-height:18px;letter-spacing:1.5px;text-transform:uppercase;color:${muted};`,
  strip: `border-collapse:collapse;table-layout:fixed;`,
  stripCell: "font-size:1px;line-height:1px;",
  swatchCell: `padding:4px 8px 12px 0;font-family:${sans};`,
  swatchChip: `height:36px;border:1px solid ${line};font-size:1px;line-height:1px;`,
  swatchName: `margin-top:6px;font-family:${sans};font-size:13px;line-height:17px;color:${muted};`,
  buttonTable: "border-collapse:separate;margin:8px 0 4px;",
  buttonCell: `background-color:${ink};`,
  button: `display:inline-block;padding:12px 20px;font-family:${sans};font-size:16px;line-height:20px;font-weight:600;color:${cream};text-decoration:none;`,
  divider: `border-top:1px solid ${line};`,
  footer: `padding:20px 24px 28px;font-family:${sans};font-size:13px;line-height:20px;color:${muted};`,
  footerParagraph: `margin:0 0 10px;font-family:${sans};font-size:13px;line-height:20px;color:${muted};`,
  footerLink: `color:${muted};text-decoration:underline;`,
} as const;
