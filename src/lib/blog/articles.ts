import { getAppEnvironment } from "@/lib/app-environment";
import { parseArticle, type Article } from "./schema";

export type { Article } from "./schema";

// Bundled at build time, as text, by both Vite (Cloudflare) and Turbopack
// (`turbopack.rules` in next.config.ts), so the Worker needs no file system.
// Each value is a module whose default export is the file's text. (Turbopack
// 16.4 returns undefined for the `import: "default"` option, so it is read here.)
const modules = import.meta.glob<{ default: string }>("../../../content/blog/*.md", {
  query: "?raw",
  eager: true,
});
const sources = Object.fromEntries(
  Object.entries(modules).map(([file, module]) => [file, module.default]),
);

export function loadArticles(files: Record<string, string> = sources): Article[] {
  const articles = Object.entries(files).map(([file, source]) =>
    parseArticle(file.replace(/^.*\/|\.md$/g, ""), source),
  );

  const slugs = new Set(articles.map((article) => article.slug));
  for (const article of articles) {
    for (const related of article.related) {
      if (!slugs.has(related)) {
        throw new Error(`content/blog/${article.slug}.md: related article "${related}" does not exist`);
      }
    }
  }

  return articles.sort(compareArticles);
}

/** Newest first; drafts (undated) after dated articles, then by title. */
function compareArticles(a: Article, b: Article) {
  const byDate = (b.publishedAt ?? "").localeCompare(a.publishedAt ?? "");
  return byDate || a.title.localeCompare(b.title);
}

const allArticles = loadArticles();

/**
 * Published articles go live by themselves on their `publishedAt` date, at
 * 00:00 UTC. The date is read on every call, so pages that use articles must
 * render per request (`dynamic = "force-dynamic"`), and nothing here may run
 * at module scope: the Workers clock reads 1970 there.
 */
export function withCurrentStatus(article: Article, now: Date = new Date()): Article {
  return article.status === "published" && article.publishedAt! > now.toISOString().slice(0, 10)
    ? { ...article, status: "scheduled" }
    : article;
}

/**
 * Drafts and scheduled articles are visible only outside production: on
 * staging and locally, so they can be reviewed. Production never renders,
 * lists or links them, and their URLs 404 there.
 */
export function showDrafts(env: Record<string, string | undefined> = process.env) {
  return getAppEnvironment(env) !== "production";
}

export function getArticles(
  env: Record<string, string | undefined> = process.env,
  articles: Article[] = allArticles,
  now: Date = new Date(),
): Article[] {
  const drafts = showDrafts(env);
  return articles
    .map((article) => withCurrentStatus(article, now))
    .filter((article) => article.status === "published" || drafts);
}

export function getPublishedArticles(articles: Article[] = allArticles, now: Date = new Date()): Article[] {
  return articles.filter((article) => withCurrentStatus(article, now).status === "published");
}

export function getArticle(slug: string, env: Record<string, string | undefined> = process.env) {
  return getArticles(env).find((article) => article.slug === slug);
}

/**
 * Up to `limit` other visible articles: the article's own `related` list
 * first, then the same category, then the newest. Drafts and scheduled
 * articles are suggested only from each other, so a published article never
 * links to unpublished work.
 */
export function getRelatedArticles(
  article: Article,
  limit = 3,
  env: Record<string, string | undefined> = process.env,
  articles: Article[] = allArticles,
): Article[] {
  const candidates = getArticles(env, articles).filter(
    (other) =>
      other.slug !== article.slug &&
      (article.status !== "published" || other.status === "published"),
  );
  const ranked = [
    ...article.related.flatMap((slug) => candidates.filter((other) => other.slug === slug)),
    ...candidates.filter((other) => other.category === article.category),
    ...candidates,
  ];

  return [...new Map(ranked.map((other) => [other.slug, other])).values()].slice(0, limit);
}

/** "October 25, 2025". Dates are calendar days, so they are formatted in UTC. */
export function formatArticleDate(date: string) {
  return new Date(`${date}T00:00:00Z`).toLocaleDateString("en-US", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}
