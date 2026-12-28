import { isSeasonSlug, seasons, type SeasonSlug } from "@/lib/seasons";
import { getSeasonPalette } from "@/lib/seasons/palette";
import { blocksText, parseMarkdown, type Block } from "./markdown";

/**
 * Article metadata, written as frontmatter at the top of each file in
 * `content/blog/`. See docs/BLOG.md for how to add or publish an article.
 */

export const blogAuthors = {
  "look-palette-team": { name: "Look Palette Team", type: "Organization" },
} as const;
export type BlogAuthorId = keyof typeof blogAuthors;

export const blogCategories = ["Color basics", "Styling", "Capsules"] as const;
export type BlogCategory = (typeof blogCategories)[number];

/**
 * Files say `draft` or `published`. `scheduled` is never written in a file: it
 * is what a published article with a future `publishedAt` counts as until then
 * (`withCurrentStatus` in ./articles).
 */
export type ArticleStatus = "draft" | "scheduled" | "published";

/** One piece of an editorial capsule, in a color from the season's palette. */
export interface CapsulePiece {
  piece: string;
  color: string;
}

export interface Article {
  slug: string;
  title: string;
  description: string;
  status: ArticleStatus;
  /** YYYY-MM-DD, from 00:00 UTC. Required once published. A future date schedules the article. */
  publishedAt?: string;
  /** YYYY-MM-DD, when a published article was meaningfully revised. */
  updatedAt?: string;
  author: BlogAuthorId;
  category: BlogCategory;
  /** A path under /images/blog/. */
  coverImage?: string;
  coverAlt?: string;
  /** Palette guides the article discusses, shown after the article. */
  palettes: SeasonSlug[];
  /** Slugs of articles to suggest first. */
  related: string[];
  /** Capsules only: the pieces, each in a best color or neutral of the one season in `palettes`. */
  capsule: CapsulePiece[];
  body: Block[];
  readingMinutes: number;
}

const allowedKeys = new Set([
  "title",
  "description",
  "status",
  "publishedAt",
  "updatedAt",
  "author",
  "category",
  "coverImage",
  "coverAlt",
  "palettes",
  "related",
  "capsule",
]);

export class ArticleError extends Error {}

const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const wordsPerMinute = 200;

/** Parses and validates one article file. Throws `ArticleError` with the slug. */
export function parseArticle(slug: string, source: string): Article {
  const fail = (message: string): never => {
    throw new ArticleError(`content/blog/${slug}.md: ${message}`);
  };

  if (!slugPattern.test(slug)) {
    fail("file names must be lowercase words joined by hyphens");
  }

  const match = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(source.replace(/\r\n?/g, "\n"));
  if (!match) {
    fail("missing frontmatter between --- lines");
  }
  const [, frontmatterSource, bodySource] = match!;
  const data = parseFrontmatter(frontmatterSource, fail);

  for (const key of Object.keys(data)) {
    if (!allowedKeys.has(key)) {
      fail(`unknown frontmatter field "${key}"`);
    }
  }

  const text = (key: string, { min = 1, max = Infinity } = {}) => {
    const value = data[key];
    if (typeof value !== "string" || value.trim() === "") {
      return fail(`"${key}" is required`);
    }
    if (value.length < min || value.length > max) {
      return fail(`"${key}" must be ${min}–${max} characters (is ${value.length})`);
    }
    return value;
  };
  const optionalText = (key: string) => {
    const value = data[key];
    if (value === undefined) {
      return undefined;
    }
    if (typeof value !== "string" || value.trim() === "") {
      return fail(`"${key}" must be text`);
    }
    return value;
  };
  const list = (key: string) => {
    const value = data[key] ?? [];
    if (!Array.isArray(value)) {
      return fail(`"${key}" must be a list like [a, b]`);
    }
    return value;
  };
  const date = (key: string) => {
    const value = optionalText(key);
    if (value !== undefined && !isIsoDate(value)) {
      fail(`"${key}" must be a real date written YYYY-MM-DD`);
    }
    return value;
  };

  const status = text("status");
  if (status !== "draft" && status !== "published") {
    fail('"status" must be draft or published');
  }

  const publishedAt = date("publishedAt");
  const updatedAt = date("updatedAt");
  if (status === "published" && !publishedAt) {
    fail('published articles need "publishedAt"');
  }
  if (updatedAt && (!publishedAt || updatedAt < publishedAt)) {
    fail('"updatedAt" must be on or after "publishedAt"');
  }

  const author = text("author");
  if (!(author in blogAuthors)) {
    fail(`unknown author "${author}" (add it to blogAuthors in src/lib/blog/schema.ts)`);
  }

  const category = text("category");
  if (!(blogCategories as readonly string[]).includes(category)) {
    fail(`"category" must be one of: ${blogCategories.join(", ")}`);
  }

  const coverImage = optionalText("coverImage");
  const coverAlt = optionalText("coverAlt");
  if (coverImage && !/^\/images\/blog\/[\w.-]+\.(avif|webp|jpg|png)$/.test(coverImage)) {
    fail('"coverImage" must be a file in /images/blog/');
  }
  if (Boolean(coverImage) !== Boolean(coverAlt)) {
    fail('"coverImage" and "coverAlt" go together');
  }

  const palettes = list("palettes");
  for (const palette of palettes) {
    if (!isSeasonSlug(palette)) {
      fail(`"${palette}" in "palettes" is not one of the 12 season slugs`);
    }
  }

  const related = list("related");
  for (const relatedSlug of related) {
    if (!slugPattern.test(relatedSlug) || relatedSlug === slug) {
      fail(`"${relatedSlug}" in "related" is not another article's slug`);
    }
  }

  const capsule = list("capsule").map((entry) => {
    const piece = /^(.{1,40}?):\s*(#[0-9a-fA-F]{6})$/.exec(entry);
    return piece ? { piece: piece[1].trim(), color: piece[2].toLowerCase() } : fail(`capsule entry "${entry}" must be written "Piece: #rrggbb"`);
  });
  if (category === "Capsules") {
    if (palettes.length !== 1) {
      fail('a capsule needs exactly one season in "palettes"');
    }
    if (capsule.length < 4 || capsule.length > 16) {
      fail('a capsule needs 4–16 pieces in "capsule"');
    }
    const { bestColors, bestNeutrals } = getSeasonPalette(palettes[0] as SeasonSlug);
    const allowed = new Set([...bestColors, ...bestNeutrals].map((color) => color.toLowerCase()));
    for (const { piece, color } of capsule) {
      if (!allowed.has(color)) {
        fail(`capsule color ${color} (${piece}) is not a best color or neutral of ${seasons[palettes[0] as SeasonSlug].name}`);
      }
    }
  } else if (capsule.length > 0) {
    fail('"capsule" is only for the Capsules category');
  }

  let body: Block[] = [];
  try {
    body = parseMarkdown(bodySource);
  } catch (error) {
    fail(error instanceof Error ? error.message : String(error));
  }
  if (body.length === 0) {
    fail("the article has no text");
  }

  const words = blocksText(body).split(/\s+/).filter(Boolean).length;

  return {
    slug,
    title: text("title", { min: 10, max: 110 }),
    description: text("description", { min: 50, max: 170 }),
    status: status as ArticleStatus,
    publishedAt,
    updatedAt,
    author: author as BlogAuthorId,
    category: category as BlogCategory,
    coverImage,
    coverAlt,
    palettes: palettes as SeasonSlug[],
    related,
    capsule,
    body,
    readingMinutes: Math.max(1, Math.round(words / wordsPerMinute)),
  };
}

type FrontmatterValue = string | string[];

/**
 * `key: value` lines only. Values are text, optionally in single or double
 * quotes, or a one-line list `[a, b]`.
 */
function parseFrontmatter(source: string, fail: (message: string) => never) {
  const data: Record<string, FrontmatterValue> = {};

  for (const line of source.split("\n")) {
    if (line.trim() === "" || line.trimStart().startsWith("#")) {
      continue;
    }
    const match = /^([A-Za-z]+):\s*(.*)$/.exec(line);
    if (!match) {
      fail(`cannot read frontmatter line "${line}"`);
    }
    const [, key, raw] = match!;
    if (key in data) {
      fail(`"${key}" is set twice`);
    }
    const value = raw.trim();
    data[key] =
      value.startsWith("[") && value.endsWith("]")
        ? value
            .slice(1, -1)
            .split(",")
            .map((item) => unquote(item.trim()))
            .filter(Boolean)
        : unquote(value);
  }

  return data;
}

function unquote(value: string) {
  const quoted = /^(['"])(.*)\1$/.exec(value);
  return quoted ? quoted[2] : value;
}

function isIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const parsed = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value);
}
