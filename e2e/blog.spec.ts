import type { Page } from "@playwright/test";
import { expect, test } from "./test";

// Both articles are drafts until editorial approval. Local builds and staging
// show drafts for review; production must not. The suite checks whichever
// behaviour the target should have, based on whether drafts are served.
const guide = "/blog/how-seasonal-color-analysis-works";
const legacy = "/blog/the-psychology-of-color-in-fashion";

async function draftsServed(page: Page) {
  const response = await page.request.get(guide);
  return response.status() === 200;
}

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

    const crumbs = (await jsonLd(page)).find((item) => item["@type"] === "BreadcrumbList");
    expect(crumbs.itemListElement.map((item: { name: string }) => item.name)).toEqual(["Home", "Blog"]);
  });

  test("lists drafts for review only where drafts are served", async ({ page }) => {
    const drafts = await draftsServed(page);
    await page.goto("/blog");

    const cards = page.getByRole("main").getByRole("article");
    if (drafts) {
      await expect(cards).toHaveCount(2);
      await expect(cards.filter({ hasText: "Draft" })).toHaveCount(2);
      await cards.getByRole("link", { name: /How Seasonal Color Analysis Works/ }).click();
      await expect(page).toHaveURL(guide);
    } else {
      await expect(cards).toHaveCount(0);
      await expect(page.getByText("The first articles are on their way")).toBeVisible();
      // Nothing published yet: the empty index stays out of search results.
      await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", /noindex/);
    }
  });

  test("cards show a visible focus outline from the keyboard", async ({ page, browserName }) => {
    test.skip(!(await draftsServed(page)), "no articles on this target");
    await page.goto("/blog");

    const link = page.getByRole("main").getByRole("link", { name: /How Seasonal Color Analysis Works/ });
    for (let presses = 0; presses < 40 && !(await link.evaluate((element) => element === document.activeElement)); presses += 1) {
      // Safari's Tab skips links unless Option is held.
      await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
    }
    await expect(link).toBeFocused();
    const card = link.locator("xpath=ancestor::article[1]");
    const outline = await card.evaluate((element) => getComputedStyle(element).outlineStyle);
    expect(outline).toBe("solid");
  });
});

test.describe("blog article", () => {
  test.beforeEach(async ({ page }) => {
    test.skip(!(await draftsServed(page)), "drafts are not served on this target");
  });

  test("has metadata, canonical and Open Graph tags, and is noindex while a draft", async ({ page }) => {
    await page.goto(guide);

    await expect(page).toHaveTitle("How Seasonal Color Analysis Works: A Beginner's Guide | Look Palette");
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `https://lookpalette.com${guide}`);
    await expect(page.locator('meta[property="og:type"]')).toHaveAttribute("content", "article");
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute("content", `https://lookpalette.com${guide}`);
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(page.getByRole("note")).toContainText("Draft for editorial review");
  });

  test("has accurate BlogPosting and breadcrumb structured data", async ({ page }) => {
    await page.goto(legacy);
    await page.waitForLoadState("networkidle");
    const data = await jsonLd(page);
    const posting = data.find((item) => item["@type"] === "BlogPosting");
    const crumbs = data.find((item) => item["@type"] === "BreadcrumbList");

    expect(posting).toMatchObject({
      headline: "The Psychology of Color in Fashion: How Colors Affect Your Mood and Perception",
      url: `https://lookpalette.com${legacy}`,
      author: { "@type": "Organization", name: "Look Palette Team" },
      datePublished: "2025-10-25",
      image: "https://lookpalette.com/images/blog/the-psychology-of-color-in-fashion.avif",
    });
    expect(crumbs.itemListElement).toHaveLength(3);

    const guideData = await (async () => {
      await page.goto(guide);
      return (await jsonLd(page)).find((item) => item["@type"] === "BlogPosting");
    })();
    // The new guide has no publication date yet, so none is claimed.
    expect(guideData).not.toHaveProperty("datePublished");
  });

  test("has one h1 and no skipped heading levels", async ({ page }) => {
    for (const path of [guide, legacy]) {
      await page.goto(path);
      // Let prefetches finish: WebKit reports cancelled ones as page errors.
      await page.waitForLoadState("networkidle");
      const levels = await headingLevels(page);

      expect(levels.filter((level) => level === 1), path).toHaveLength(1);
      expect(levels[0], path).toBe(1);
      levels.forEach((level, index) => {
        if (index > 0) {
          expect(level - levels[index - 1], `${path} heading ${index}`).toBeLessThanOrEqual(1);
        }
      });
    }
  });

  test("shows the author, reading time and breadcrumbs", async ({ page }) => {
    await page.goto(legacy);

    await expect(page.getByText("By Look Palette Team")).toBeVisible();
    await expect(page.locator("main time").first()).toHaveAttribute("datetime", "2025-10-25");
    await expect(page.getByText(/\d+ min read/).first()).toBeVisible();
    const breadcrumb = page.getByRole("navigation", { name: "Breadcrumb" });
    await expect(breadcrumb.getByRole("link", { name: "Blog" })).toHaveAttribute("href", "/blog");
    await expect(breadcrumb.locator('[aria-current="page"]')).toContainText("The Psychology of Color");
  });

  test("links to all 12 palette guides, the assessment and related articles", async ({ page }) => {
    await page.goto(guide);
    const main = page.getByRole("main");

    const palettes = main.getByRole("region", { name: "Palette guides in this article" }).getByRole("link");
    await expect(palettes).toHaveCount(12);
    await expect(main.getByRole("link", { name: "free self-assessment" }).first()).toHaveAttribute(
      "href",
      "/tools/seasonal-color-analysis",
    );
    await expect(main.getByRole("region", { name: "More articles" }).getByRole("article")).toHaveCount(1);

    await palettes.filter({ hasText: "Deep Winter" }).click();
    await expect(page).toHaveURL("/palettes/deep-winter");
  });

  test("never links to the hidden shop", async ({ page }) => {
    for (const path of ["/blog", guide, legacy]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(page.locator('a[href^="/shop"]'), path).toHaveCount(0);
    }
  });
});

test.describe("blog 404s and crawling", () => {
  test("unknown articles render the 404 page", async ({ page }) => {
    const response = await page.goto("/blog/not-an-article");

    expect(response?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1, name: "That page does not exist." })).toBeVisible();
  });

  test("robots.txt names the sitemap and keeps the shop out", async ({ request }) => {
    const text = await (await request.get("/robots.txt")).text();

    expect(text).toContain("Sitemap: https://lookpalette.com/sitemap.xml");
    expect(text).toMatch(/User-Agent: \*/i);
    expect(text).toContain("Disallow: /shop");
  });

  test("the sitemap never lists drafts, the shop or the API", async ({ request }) => {
    const xml = await (await request.get("/sitemap.xml")).text();

    expect(xml).not.toContain("how-seasonal-color-analysis-works");
    expect(xml).not.toContain("the-psychology-of-color-in-fashion");
    expect(xml).not.toMatch(/\/shop|\/api\//);
    expect(xml).toContain("https://lookpalette.com/palettes/deep-winter");
  });
});
