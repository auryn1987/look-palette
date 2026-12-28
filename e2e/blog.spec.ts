import type { Page } from "@playwright/test";
import { expect, test } from "./test";

// The first published article. Draft handling (404 in production, never in
// the sitemap) is covered by tests/blog-content.test.ts and the smoke test.
const guide = "/blog/how-seasonal-color-analysis-works";
const guideTitle = "How Seasonal Color Analysis Works: A Beginner's Guide";

async function jsonLd(page: Page) {
  const scripts = await page.locator('script[type="application/ld+json"]').allTextContents();
  return scripts.flatMap((text) => {
    const data = JSON.parse(text);
    return Array.isArray(data) ? data : [data];
  });
}

async function headingLevels(page: Page) {
  return page
    .locator("main")
    .locator("h1, h2, h3, h4, h5, h6")
    .evaluateAll((elements) => elements.map((element) => Number(element.tagName.slice(1))));
}

test.describe("blog index", () => {
  test("has one h1, breadcrumbs, a canonical URL and unique metadata", async ({ page }) => {
    await page.goto("/blog");

    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Seasonal color, explained");
    await expect(page.getByRole("navigation", { name: "Breadcrumb" })).toBeVisible();
    await expect(page).toHaveTitle("Blog: Seasonal Color Guides | Look Palette");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", "https://lookpalette.com/blog");
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /seasonal color analysis/);
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", "https://lookpalette.com/blog");

    const crumbs = (await jsonLd(page)).find((item) => item["@type"] === "BreadcrumbList");
    expect(crumbs.itemListElement.map((item: { name: string }) => item.name)).toEqual(["Home", "Blog"]);
  });

  test("lists the published guide and is indexable", async ({ page }) => {
    await page.goto("/blog");

    // With published articles, the index must not carry a robots noindex tag.
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    const card = page.getByRole("main").getByRole("article").filter({ hasText: guideTitle });
    await expect(card).toHaveCount(1);
    await expect(card.getByText("Draft", { exact: true })).toHaveCount(0);
    await expect(card.locator("time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
    await card.getByRole("link", { name: guideTitle }).click();
    await expect(page).toHaveURL(guide);
  });

  test("is linked from the footer", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("contentinfo").getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
  });

  test("cards show a visible focus outline from the keyboard", async ({ page, browserName }) => {
    await page.goto("/blog");

    const link = page.getByRole("main").getByRole("link", { name: guideTitle });
    for (let presses = 0; presses < 40 && !(await link.evaluate((element) => element === document.activeElement)); presses += 1) {
      // Safari's Tab skips links unless Option is held.
      await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    }
    await expect(link).toBeFocused();
    const card = link.locator("xpath=ancestor::article[1]");
    expect(await card.evaluate((element) => getComputedStyle(element).outlineStyle)).toBe("solid");
  });
});

test.describe("blog article", () => {
  test("has metadata, canonical and Open Graph tags, and is indexable", async ({ page }) => {
    await page.goto(guide);

    await expect(page).toHaveTitle(`${guideTitle} | Look Palette`);
    await expect(page.locator('meta[name="description"]')).toHaveAttribute("content", /warmth, lightness and chroma/);
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://lookpalette.com${guide}`);
    // Rendered per request, so check the raw HTML: these must not be streamed into <body>.
    for (const path of [guide, "/blog", "/palettes/soft-autumn"]) {
      const head = (await (await page.request.get(path)).text()).split("</head>")[0];
      expect(head, path).toContain("<title>");
      expect(head, path).toContain('rel="canonical"');
    }
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", `https://lookpalette.com${guide}`);
    await expect(page.locator('meta[property="og:title"]')).toHaveAttribute("content", guideTitle);
    await expect(page.locator('meta[property="article:published_time"]')).toHaveAttribute("content", /^\d{4}-\d{2}-\d{2}/);
    await expect(page.locator('meta[name="twitter:card"]')).toHaveAttribute("content", "summary_large_image");
    await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
    await expect(page.getByRole("note")).toHaveCount(0);
  });

  test("has accurate BlogPosting and breadcrumb structured data", async ({ page }) => {
    await page.goto(guide);
    await page.waitForLoadState("networkidle");
    const data = await jsonLd(page);
    const posting = data.find((item) => item["@type"] === "BlogPosting");
    const crumbs = data.find((item) => item["@type"] === "BreadcrumbList");
    const published = await page.locator("main header time").getAttribute("datetime");

    expect(posting).toEqual({
      "@context": "https://schema.org",
      "@type": "BlogPosting",
      headline: guideTitle,
      description: expect.stringContaining("warmth, lightness and chroma"),
      url: `https://lookpalette.com${guide}`,
      mainEntityOfPage: `https://lookpalette.com${guide}`,
      inLanguage: "en",
      articleSection: "Color basics",
      author: { "@type": "Organization", name: "Look Palette Team" },
      publisher: { "@type": "Organization", name: "Look Palette", url: "https://lookpalette.com/" },
      datePublished: published,
      dateModified: published,
    });
    expect(crumbs.itemListElement.map((item: { item: string }) => item.item)).toEqual([
      "https://lookpalette.com/",
      "https://lookpalette.com/blog",
      `https://lookpalette.com${guide}`,
    ]);
  });

  test("has one h1 and no skipped heading levels", async ({ page }) => {
    await page.goto(guide);
    const levels = await headingLevels(page);

    expect(levels.filter((level) => level === 1)).toHaveLength(1);
    expect(levels[0]).toBe(1);
    levels.forEach((level, index) => {
      if (index > 0) {
        expect(level - levels[index - 1], `heading ${index}`).toBeLessThanOrEqual(1);
      }
    });
  });

  test("shows the author, date, reading time and breadcrumbs", async ({ page }) => {
    await page.goto(guide);

    await expect(page.getByText("By Look Palette Team")).toBeVisible();
    await expect(page.locator("main header time")).toHaveAttribute("datetime", /^\d{4}-\d{2}-\d{2}$/);
    await expect(page.getByText(/\d+ min read/).first()).toBeVisible();
    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(breadcrumb.getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
    await expect(breadcrumb.locator('[aria-current="page"]')).toHaveText(guideTitle);
  });

  test("links to all 12 palette guides, the assessment and the color picker", async ({ page }) => {
    await page.goto(guide);
    const main = page.getByRole("main");

    const palettes = main.getByRole("region", { name: "Palette guides in this article" }).getByRole("link");
    await expect(palettes).toHaveCount(12);
    await expect(main.getByRole("link", { name: "free self-assessment" }).first()).toHaveAttribute(
      "href",
      "/tools/seasonal-color-analysis",
    );
    await expect(main.getByRole("link", { name: "image color picker" })).toHaveAttribute("href", "/tools/color-picker");

    await palettes.filter({ hasText: "Deep Winter" }).click();
    await expect(page).toHaveURL("/palettes/deep-winter");
  });

  for (const width of [390, 768, 1440]) {
    test(`palette names and swatches stay side by side at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto(guide);
      await page.evaluate(async () => { await document.fonts.ready; });
      const links = page.getByRole("region", { name: "Palette guides in this article" }).getByRole("link");
      await expect(links).toHaveCount(12);
      const heights = new Set<number>();
      for (const link of await links.all()) {
        const tag = (await link.boundingBox())!;
        const label = (await link.locator(":scope > span").first().boundingBox())!;
        const strip = (await link.locator(":scope > span[aria-hidden]").boundingBox())!;
        heights.add(Math.round(tag.height));
        expect(strip.x - (label.x + label.width)).toBeGreaterThanOrEqual(8);
        expect(strip.width).toBeGreaterThan(50);
      }
      expect(heights.size).toBe(1);
    });
  }

  test("never links to the hidden shop from its content", async ({ page }) => {
    for (const path of ["/blog", guide]) {
      await page.goto(path);
      // Let prefetches finish: WebKit reports cancelled ones as page errors.
      await page.waitForLoadState("networkidle");
      // The header's "Shop" item exists only where the shop is enabled (smoke covers production).
      await expect(page.getByRole("main").locator('a[href^="/shop"]'), path).toHaveCount(0);
    }
  });
});

test.describe("blog 404s and crawling", () => {
  for (const path of ["/blog/not-an-article", "/blog/the-psychology-of-color-in-fashion"]) {
    test(`${path} renders the 404 page`, async ({ page }) => {
      const response = await page.goto(path);

      expect(response?.status()).toBe(404);
      await expect(page.getByRole("heading", { level: 1, name: "That page does not exist." })).toBeVisible();
    });
  }

  test("robots.txt names the sitemap and keeps the shop out", async ({ request }) => {
    const text = await (await request.get("/robots.txt")).text();

    expect(text).toContain("Sitemap: https://lookpalette.com/sitemap.xml");
    expect(text).toMatch(/User-Agent: \*/i);
    expect(text).toContain("Disallow: /shop");
  });

  test("the sitemap lists the blog and the published guide, never the shop or the API", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();

    expect(xml).toContain("<loc>https://lookpalette.com/blog</loc>");
    expect(xml).toContain(`<loc>https://lookpalette.com${guide}</loc>`);
    expect(xml).not.toContain("the-psychology-of-color-in-fashion");
    expect(xml).not.toMatch(/\/shop|\/api\//);
  });
});
