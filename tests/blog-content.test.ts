import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import {
  getArticles,
  getPublishedArticles,
  getRelatedArticles,
  loadArticles,
  type Article,
} from "@/lib/blog/articles";
import { blockLinks } from "@/lib/blog/markdown";
import { ArticleError, parseArticle } from "@/lib/blog/schema";
import { blogPostingJsonLd, serializeJsonLd } from "@/lib/blog/structured-data";
import { pageContentDates } from "@/lib/content-dates";
import { seasonSlugs } from "@/lib/seasons";

const root = path.resolve(import.meta.dirname, "..");
const articles = loadArticles();
const production = { LOOK_PALETTE_ENV: "production" };
const vercelProduction = { VERCEL: "1", VERCEL_ENV: "production" };
const staging = { LOOK_PALETTE_ENV: "preview" };

/** Every page route without a dynamic segment, e.g. "/faq". */
function staticRoutes() {
  return readdirSync(path.join(root, "src/app"), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && entry.name === "page.tsx")
    .map((entry) => path.relative(path.join(root, "src/app"), entry.parentPath).split(path.sep).join("/"))
    .filter((route) => !route.includes("["))
    .map((route) => `/${route}`.replace(/\/$/, "") || "/");
}

function article(overrides: Partial<Article>): Article {
  return {
    slug: "example",
    title: "An example article",
    description: "An example description that is long enough to be valid here.",
    status: "published",
    publishedAt: "2026-01-01",
    author: "look-palette-team",
    category: "Color basics",
    palettes: [],
    related: [],
    capsule: [],
    body: [],
    readingMinutes: 1,
    ...overrides,
  };
}

const validSource = (frontmatter: string) => `---\n${frontmatter}\n---\n\nSome text.\n`;
const baseFrontmatter = [
  'title: "A valid article title"',
  'description: "A valid description that is comfortably longer than fifty characters."',
  "author: look-palette-team",
  "category: Color basics",
].join("\n");

describe("blog content", () => {
  it("has at least one article and every file is valid", () => {
    expect(articles.length).toBeGreaterThan(0);
  });

  it("has unique titles and descriptions", () => {
    for (const key of ["title", "description"] as const) {
      const values = articles.map((item) => item[key].toLowerCase());
      expect(new Set(values).size, key).toBe(values.length);
    }
  });

  it("has cover images that exist in public/", () => {
    for (const item of articles.filter((entry) => entry.coverImage)) {
      expect(existsSync(path.join(root, "public", item.coverImage!)), item.slug).toBe(true);
    }
  });

  it("links only to pages that exist, and never to the shop", () => {
    const routes = new Set([
      ...staticRoutes().filter((route) => !route.startsWith("/shop")),
      ...seasonSlugs.map((slug) => `/palettes/${slug}`),
      "/blog",
    ]);

    for (const item of articles) {
      const visible = new Set(
        articles
          // An article may link only to ones that are live by the time it is.
          .filter(
            (other) =>
              item.status === "draft" || (other.status === "published" && other.publishedAt! <= item.publishedAt!),
          )
          .map((other) => `/blog/${other.slug}`),
      );
      for (const href of blockLinks(item.body).filter((link) => link.startsWith("/"))) {
        const target = href.split(/[?#]/)[0];
        expect(routes.has(target) || visible.has(target), `${item.slug} links to ${href}`).toBe(true);
      }
    }
  });

  it("names only articles that exist as related", () => {
    expect(() =>
      loadArticles({ "/content/blog/one.md": validSource(`${baseFrontmatter}\nstatus: draft\nrelated: [missing]`) }),
    ).toThrow(/related article "missing" does not exist/);
  });
});

describe("scheduled articles", () => {
  const scheduled = article({ slug: "scheduled", publishedAt: "2026-03-02", palettes: ["soft-autumn"] });
  const live = article({ slug: "live", related: ["scheduled"] });
  const fixtures = [scheduled, live];
  const slugs = (items: Article[]) => items.map((item) => item.slug);
  const before = new Date("2026-03-01T23:59:59Z");
  const after = new Date("2026-03-02T00:00:00Z");

  it("go live in production on their date, at 00:00 UTC", () => {
    expect(slugs(getArticles(production, fixtures, before))).toEqual(["live"]);
    expect(slugs(getPublishedArticles(fixtures, before))).toEqual(["live"]);
    expect(slugs(getArticles(production, fixtures, after))).toEqual(["scheduled", "live"]);
    expect(slugs(getPublishedArticles(fixtures, after))).toEqual(["scheduled", "live"]);
  });

  it("are shown on staging, marked as scheduled", () => {
    expect(getArticles(staging, fixtures, before).map((item) => item.status)).toEqual(["scheduled", "published"]);
  });

  it("are not suggested from a live article until their date", () => {
    vi.useFakeTimers({ now: before });
    try {
      expect(getRelatedArticles(live, 3, staging, fixtures)).toEqual([]);
      vi.setSystemTime(after);
      expect(slugs(getRelatedArticles(live, 3, staging, fixtures))).toEqual(["scheduled"]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("cannot be written as a status", () => {
    expect(() => parseArticle("valid", validSource(`${baseFrontmatter}\nstatus: scheduled`))).toThrow(ArticleError);
  });

  it("are read per request by every route that uses articles", () => {
    for (const file of ["blog/page.tsx", "blog/[slug]/page.tsx", "palettes/[palette]/page.tsx", "sitemap.ts"]) {
      expect(readFileSync(path.join(root, "src/app", file), "utf8"), file).toContain('dynamic = "force-dynamic"');
    }
  });
});

describe("blog drafts", () => {
  const fixtures = [
    article({ slug: "published-a", publishedAt: "2026-02-01", category: "Styling" }),
    article({ slug: "published-b", publishedAt: "2026-01-01" }),
    article({ slug: "draft-a", status: "draft", publishedAt: undefined, related: ["published-b"] }),
  ];

  it("are hidden in production on Cloudflare and Vercel", () => {
    for (const env of [production, vercelProduction]) {
      expect(getArticles(env, fixtures).map((item) => item.slug)).toEqual(["published-a", "published-b"]);
    }
  });

  it("are shown on staging and locally for review", () => {
    expect(getArticles(staging, fixtures)).toHaveLength(3);
    expect(getArticles({}, fixtures)).toHaveLength(3);
  });

  it("are never suggested from a published article", () => {
    const related = getRelatedArticles(fixtures[1], 3, staging, fixtures).map((item) => item.slug);
    expect(related).toEqual(["published-a"]);
  });

  it("can suggest published articles, their own related list first", () => {
    const related = getRelatedArticles(fixtures[2], 3, staging, fixtures).map((item) => item.slug);
    expect(related).toEqual(["published-b", "published-a"]);
  });

  it("are left out of getPublishedArticles", () => {
    expect(getPublishedArticles(fixtures).map((item) => item.slug)).toEqual(["published-a", "published-b"]);
  });
});

describe("article metadata validation", () => {
  it("accepts a valid draft and published article", () => {
    expect(parseArticle("valid", validSource(`${baseFrontmatter}\nstatus: draft`)).status).toBe("draft");
    expect(
      parseArticle("valid", validSource(`${baseFrontmatter}\nstatus: published\npublishedAt: 2026-03-01`)).publishedAt,
    ).toBe("2026-03-01");
  });

  it.each([
    ["a published article without a date", `${baseFrontmatter}\nstatus: published`],
    ["an impossible date", `${baseFrontmatter}\nstatus: published\npublishedAt: 2026-02-30`],
    ["an update before publication", `${baseFrontmatter}\nstatus: published\npublishedAt: 2026-03-01\nupdatedAt: 2026-02-01`],
    ["an unknown status", `${baseFrontmatter}\nstatus: scheduled`],
    ["an unknown field", `${baseFrontmatter}\nstatus: draft\ntags: [a]`],
    ["an unknown author", baseFrontmatter.replace("look-palette-team", "someone") + "\nstatus: draft"],
    ["an unknown category", baseFrontmatter.replace("Color basics", "News") + "\nstatus: draft"],
    ["a cover image without alt text", `${baseFrontmatter}\nstatus: draft\ncoverImage: /images/blog/a.avif`],
    ["a cover image outside /images/blog", `${baseFrontmatter}\nstatus: draft\ncoverImage: /hero/a.avif\ncoverAlt: A`],
    ["an unknown palette", `${baseFrontmatter}\nstatus: draft\npalettes: [spring]`],
    ["a short description", `${baseFrontmatter.replace(/description: .*/, 'description: "Too short."')}\nstatus: draft`],
    ["a duplicated field", `${baseFrontmatter}\nstatus: draft\nstatus: draft`],
  ])("rejects %s", (_label, frontmatter) => {
    expect(() => parseArticle("valid", validSource(frontmatter))).toThrow(ArticleError);
  });

  const capsuleFrontmatter = (palettes: string, pieces: string, category = "Capsules") =>
    `${baseFrontmatter.replace("Color basics", category)}\nstatus: draft\npalettes: [${palettes}]\ncapsule: [${pieces}]`;
  const softAutumnPieces = "Trousers: #514E3D, Knit: #f7f2e3, Cardigan: #76a47e, Scarf: #da847e";

  it("accepts a capsule in its season's colors, normalizing the hex", () => {
    expect(parseArticle("valid", validSource(capsuleFrontmatter("soft-autumn", softAutumnPieces))).capsule).toEqual([
      { piece: "Trousers", color: "#514e3d" },
      { piece: "Knit", color: "#f7f2e3" },
      { piece: "Cardigan", color: "#76a47e" },
      { piece: "Scarf", color: "#da847e" },
    ]);
  });

  it.each([
    ["a color outside the season's palette", capsuleFrontmatter("soft-autumn", softAutumnPieces.replace("#da847e", "#000000"))],
    ["a capsule for two seasons", capsuleFrontmatter("soft-autumn, soft-summer", softAutumnPieces)],
    ["a capsule without a season", capsuleFrontmatter("", softAutumnPieces)],
    ["too few pieces", capsuleFrontmatter("soft-autumn", "Trousers: #514e3d")],
    ["a piece without a color", capsuleFrontmatter("soft-autumn", softAutumnPieces.replace(": #da847e", ""))],
    ["capsule pieces outside the Capsules category", capsuleFrontmatter("soft-autumn", softAutumnPieces, "Styling")],
  ])("rejects %s", (_label, frontmatter) => {
    expect(() => parseArticle("valid", validSource(frontmatter))).toThrow(ArticleError);
  });

  it("rejects file names that are not lowercase slugs", () => {
    expect(() => parseArticle("Bad_Name", validSource(`${baseFrontmatter}\nstatus: draft`))).toThrow(ArticleError);
  });

  it("rejects raw HTML in the body", () => {
    expect(() =>
      parseArticle("valid", `---\n${baseFrontmatter}\nstatus: draft\n---\n\n<script>alert(1)</script>\n`),
    ).toThrow(ArticleError);
  });
});

describe("BlogPosting structured data", () => {
  it("uses only known fields, with the canonical URL", () => {
    const data = blogPostingJsonLd(
      article({ slug: "known", updatedAt: "2026-02-01", coverImage: "/images/blog/a.avif", coverAlt: "A" }),
    );

    expect(data).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: "An example article",
      description: "An example description that is long enough to be valid here.",
      url: "https://lookpalette.com/blog/known",
      mainEntityOfPage: "https://lookpalette.com/blog/known",
      inLanguage: "en",
      articleSection: "Color basics",
      author: { "@type": "Organization", name: "Look Palette Team" },
      publisher: { "@type": "Organization", name: "Look Palette", url: "https://lookpalette.com/" },
      datePublished: "2026-01-01",
      dateModified: "2026-02-01",
      image: "https://lookpalette.com/images/blog/a.avif",
    });
  });

  it("has no dates for a draft", () => {
    const data = blogPostingJsonLd(article({ status: "draft", publishedAt: undefined }));
    expect(data).not.toHaveProperty("datePublished");
    expect(data).not.toHaveProperty("dateModified");
  });

  it("cannot close its script element", () => {
    expect(serializeJsonLd({ headline: "</script><script>alert(1)</script>" })).not.toContain("<");
  });
});

describe("sitemap and robots", () => {
  it("lists published articles and never drafts", async () => {
    vi.resetModules();
    vi.doMock("@/lib/blog/articles", () => ({
      getPublishedArticles: () => [
        article({ slug: "newest", publishedAt: "2026-03-01", updatedAt: "2026-04-01" }),
        article({ slug: "older", publishedAt: "2026-01-01" }),
      ],
    }));
    const { default: sitemap } = await import("@/app/sitemap");
    const urls = (await sitemap()).map((entry) => entry.url);
    vi.doUnmock("@/lib/blog/articles");

    expect(urls).toContain("https://lookpalette.com/blog");
    expect(urls).toContain("https://lookpalette.com/blog/newest");
    expect(urls).toContain("https://lookpalette.com/blog/older");
  });

  it("leaves the blog out while nothing is published, and never lists drafts or the shop", async () => {
    vi.resetModules();
    const { default: sitemap } = await import("@/app/sitemap");
    const urls = (await sitemap()).map((entry) => entry.url);
    const published = getPublishedArticles(articles);

    for (const item of articles) {
      expect(urls.includes(`https://lookpalette.com/blog/${item.slug}`), item.slug).toBe(published.includes(item));
    }
    expect(urls.includes("https://lookpalette.com/blog")).toBe(published.length > 0);
    expect(urls.filter((url) => /\/shop\b|\/api\//.test(url))).toEqual([]);
  });

  it("dates pages by their content, and guides by their newest published article", async () => {
    vi.resetModules();
    vi.doMock("@/lib/blog/articles", () => ({
      getPublishedArticles: () => [
        article({ slug: "about-soft-autumn", publishedAt: "2099-01-02", palettes: ["soft-autumn"] }),
      ],
    }));
    const { default: sitemap } = await import("@/app/sitemap");
    const { pageContentDates, paletteGuidesContentDate } = await import("@/lib/content-dates");
    const entries = await sitemap();
    vi.doUnmock("@/lib/blog/articles");
    const date = (url: string) =>
      (entries.find((entry) => entry.url === `https://lookpalette.com${url}`)?.lastModified as Date)
        .toISOString()
        .slice(0, 10);

    const today = new Date().toISOString().slice(0, 10);
    for (const [route, value] of Object.entries(pageContentDates)) {
      expect(value <= today, route).toBe(true);
      expect(date(route), route).toBe(value);
    }
    expect(paletteGuidesContentDate <= today).toBe(true);
    expect(date("/palettes/soft-autumn")).toBe("2099-01-02");
    expect(date("/palettes/cool-winter")).toBe(paletteGuidesContentDate);
  });

  it("lists only pages that exist", () => {
    const routes = new Set(staticRoutes());
    for (const route of Object.keys(pageContentDates)) {
      expect(routes.has(route || "/"), route).toBe(true);
    }
  });

  it("points robots.txt at the sitemap and keeps the shop and API out", async () => {
    const { default: robots } = await import("@/app/robots");

    expect(robots()).toEqual({
      rules: { userAgent: "*", allow: "/", disallow: ["/api/", "/shop"] },
      sitemap: "https://lookpalette.com/sitemap.xml",
    });
  });
});
