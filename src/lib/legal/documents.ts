import { parseMarkdown, type Block } from "@/lib/blog/markdown";

// The approved legal texts (T14.5), bundled as text like the blog articles
// (src/lib/blog/articles.ts), and parsed with the same safe Markdown subset:
// no raw HTML, no tables, no code. Their review history and evidence are in
// docs/legal-review/.
const modules = import.meta.glob<{ default: string }>("../../../content/legal/*.md", {
  query: "?raw",
  eager: true,
});
const sources = Object.fromEntries(
  Object.entries(modules).map(([file, module]) => [file.replace(/^.*\/|\.md$/g, ""), module.default]),
);

export type LegalSlug = "privacy-policy" | "terms-of-use";

export interface LegalDocument {
  slug: LegalSlug;
  title: string;
  description: string;
  /** ISO date shown as "Last updated". Set to the production publication date. */
  lastUpdated: string;
  blocks: Block[];
}

const meta: Record<LegalSlug, Omit<LegalDocument, "slug" | "blocks">> = {
  "privacy-policy": {
    title: "Privacy Policy",
    description:
      "What information Look Palette collects, why, who helps us handle it, and the choices you have.",
    lastUpdated: "2026-12-11",
  },
  "terms-of-use": {
    title: "Terms of Use",
    description: "The terms for using Look Palette's free website, guides and tools.",
    lastUpdated: "2026-12-11",
  },
};

export function getLegalDocument(slug: LegalSlug, files: Record<string, string> = sources): LegalDocument {
  const source = files[slug];
  if (source === undefined) {
    throw new Error(`content/legal/${slug}.md is missing`);
  }
  return { slug, ...meta[slug], blocks: parseMarkdown(source) };
}

/** "2026-12-11" → "December 11, 2026" (the site's American English). */
export function formatLegalDate(isoDate: string) {
  const [year, month, day] = isoDate.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, day)).toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  });
}
