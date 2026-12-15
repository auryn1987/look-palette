import AxeBuilder from "@axe-core/playwright";
import { canonical, quick } from "../tests/assessment/fixtures";
import { answerUntilResult } from "./quiz";
import { expect, paletteSlugs, test } from "./test";

// Shop Your Palette: preview-only prototype with synthetic fixtures. These
// tests run against local builds, where the shop is enabled; production 404s
// are covered by the smoke test and tests/shop-preview-safety.test.ts.
// External targets 404 the shop unless they are a preview build with the shop
// enabled, which E2E_SHOP_PREVIEW=1 declares (e.g. the Cloudflare Worker in CI).
test.skip(
  Boolean(process.env.E2E_BASE_URL) && process.env.E2E_SHOP_PREVIEW !== "1",
  "the shop is preview-only; production must 404 (see smoke)",
);

const phone = { width: 390, height: 844 };

test.describe("shop: entry and navigation", () => {
  test("/shop lets visitors who know their season go straight in, without the quiz", async ({ page }) => {
    await page.goto("/shop");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Clothes in your seasonal colors");
    for (const [slug, name] of paletteSlugs) {
      await expect(page.getByRole("link", { name: `Shop ${name}` })).toHaveAttribute("href", `/shop/${slug}`);
    }
    await expect(page.getByRole("link", { name: /Find it with the free color assessment/ })).toHaveAttribute(
      "href",
      "/tools/seasonal-color-analysis",
    );
  });

  for (const [slug, name] of paletteSlugs) {
    test(`/shop/${slug} renders ${name} directly`, async ({ page }) => {
      const response = await page.goto(`/shop/${slug}`);
      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
      await expect(page.getByRole("heading", { level: 2, name: `Clothing in ${name} colors` })).toBeVisible();
      await expect(page.locator("article").first()).toBeVisible();
    });
  }

  test("is marked as a development preview and never indexed", async ({ page }) => {
    const response = await page.goto("/shop/warm-autumn");
    expect(response?.headers()["x-robots-tag"]).toBe("noindex, nofollow");
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute("content", "noindex, nofollow");
    await expect(page.getByRole("note", { name: "Development preview" })).toContainText("made-up sample");
  });

  test("category links filter products and mark the current category", async ({ page }) => {
    await page.goto("/shop/warm-autumn");
    const categories = page.getByRole("navigation", { name: "Clothing categories" });
    await expect(categories.getByRole("link", { name: "All" })).toHaveAttribute("aria-current", "page");

    await categories.getByRole("link", { name: "Knitwear" }).click();
    await expect(page).toHaveURL(/\/shop\/warm-autumn\?category=knitwear$/);
    await expect(page.getByRole("heading", { level: 2, name: "Knitwear in Warm Autumn colors" })).toBeVisible();
    await expect(categories.getByRole("link", { name: "Knitwear" })).toHaveAttribute("aria-current", "page");
    // The current chip is dark, so its text must be white (axe reports this as "incomplete", not a violation).
    await expect(categories.getByRole("link", { name: "Knitwear" })).toHaveCSS("color", "rgb(255, 255, 255)");
  });

  test("switching season keeps the category and needs no quiz", async ({ page }) => {
    await page.goto("/shop/warm-autumn?category=outerwear");
    const seasonsNav = page.getByRole("navigation", { name: "Other seasons" });
    // Related seasons first: sister, then wheel neighbours.
    await expect(seasonsNav.getByRole("listitem").first()).toHaveText("Warm Spring");
    await seasonsNav.getByText("All 12 seasons").click();
    await seasonsNav.getByRole("link", { name: "Cool Winter" }).click();
    await expect(page).toHaveURL(/\/shop\/cool-winter\?category=outerwear$/);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Cool Winter");
  });

  test("related seasons are listed once each and never include the current season", async ({ page }) => {
    for (const [slug, name] of paletteSlugs) {
      await page.goto(`/shop/${slug}`);
      const related = await page
        .getByRole("navigation", { name: "Other seasons" })
        .locator("> ul > li")
        .allInnerTexts();
      expect(related.length, slug).toBeGreaterThanOrEqual(2);
      expect(new Set(related).size, `${slug}: ${related.join(", ")}`).toBe(related.length);
      expect(related, slug).not.toContain(name);
    }
  });

  test("unknown seasons, categories and products are 404s", async ({ page }) => {
    expect((await page.goto("/shop/autumn"))?.status()).toBe(404);
    expect((await page.goto("/shop/warm-autumn?category=shoes"))?.status()).toBe(404);
    expect((await page.goto("/shop/warm-autumn/product/fx-does-not-exist"))?.status()).toBe(404);
    for (const bad of ["0", "abc", "01", "1000"]) {
      expect((await page.goto(`/shop/warm-autumn?page=${bad}`))?.status(), bad).toBe(404);
    }
  });

  test("a page past the last shows the last page, without page links for a single page", async ({ page }) => {
    expect((await page.goto("/shop/warm-autumn?page=9"))?.status()).toBe(200);
    await expect(page.locator("article").first()).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Product pages" })).toHaveCount(0);
  });

  test("the header, palette guides and assessment results lead into the shop (preview builds)", async ({ page }) => {
    await page.goto("/palettes/warm-autumn");
    await expect(page.getByRole("banner").getByRole("link", { name: "Shop", exact: true }).first()).toHaveAttribute("href", "/shop");
    const panel = page.getByRole("region", { name: "Clothes in Warm Autumn colors" });
    await panel.getByRole("link", { name: "Shop Warm Autumn" }).click();
    await expect(page).toHaveURL("/shop/warm-autumn");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Warm Autumn");
  });

  test("an assessment result links to its season's shop with nothing from the answers", async ({ page }) => {
    await page.goto("/tools/seasonal-color-analysis/quiz?mode=quick");
    await answerUntilResult(page, quick(canonical["soft-summer"]));
    await expect(page.getByRole("link", { name: "Shop Soft Summer colors" })).toHaveAttribute("href", "/shop/soft-summer");
  });
});

test.describe("shop: product variants", () => {
  test("a card opens the product in the same colourway it showed", async ({ page }) => {
    await page.goto("/shop/deep-autumn?category=knitwear");
    const card = page.locator("article").first();
    const shownIn = (await card.getByText(/^Shown in /).innerText()).replace(/^Shown in /, "").replace(/\s*\(.*\)$/, "");
    await card.getByRole("heading", { level: 3 }).getByRole("link").click();
    await expect(page).toHaveURL(/\/shop\/deep-autumn\/product\/fx-[a-z-]+\?colour=/);
    await expect(page.getByText(/^Color:/)).toContainText(shownIn);
    await expect(page.getByRole("link", { name: shownIn, exact: true })).toHaveAttribute("aria-current", "true");
  });

  test("a product whose title names a colour is shown in a colour that actually matches", async ({ page }) => {
    await page.goto("/shop/cool-winter?category=knitwear");
    const card = page.locator("article", { hasText: "Sample Rust-Stitch Cardigan" });
    await expect(card).toBeVisible();
    await expect(card.getByText(/^Shown in /)).not.toContainText("Rust");
  });

  test("product pages label the colourway as a pick for the season, in plain language", async ({ page }) => {
    await page.goto("/shop/warm-autumn/product/fx-wool-coat");
    await expect(page.getByText("Warm Autumn pick")).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Warm Autumn colors" })).toBeVisible();
    await expect(page.getByText(/^Also a good fit for/)).toBeVisible();
    await expect(page.getByText(/approved|reviewed/i)).toHaveCount(0);
  });

  test("an unapproved or unreviewed colour in the URL falls back to an approved colourway", async ({ page }) => {
    // Rust is approved for the autumns, not Cool Winter.
    await page.goto("/shop/cool-winter/product/fx-rust-stitch-cardigan?colour=fx-rust-stitch-cardigan--rust");
    await expect(page.getByText(/^Color:/)).not.toContainText("Rust");
    const colours = page.locator("section", { has: page.getByRole("heading", { name: "Cool Winter colors" }) });
    await expect(colours.getByRole("link", { name: "Rust", exact: true })).toHaveCount(0);
    // Black is unreviewed on the wrap dress.
    await page.goto("/shop/cool-winter/product/fx-wrap-dress?colour=fx-wrap-dress--black");
    await expect(page.getByText(/^Color:/)).not.toContainText("Black");
  });

  test("a product with no colourway approved for the season is a 404", async ({ page }) => {
    expect((await page.goto("/shop/deep-autumn/product/fx-straight-jeans"))?.status()).toBe(404);
  });

  test("offers are clearly samples and the retailer button is disabled", async ({ page }) => {
    await page.goto("/shop/warm-autumn/product/fx-wool-coat");
    const offer = page.getByRole("region", { name: /Where to buy in/ });
    await expect(offer.getByText("Sample offer, not real")).toBeVisible();
    await expect(offer.getByText(/^Sample Retailer [ABC]$/)).toBeVisible();
    await expect(offer.getByRole("button", { name: "View at retailer" })).toBeDisabled();
    await expect(offer.getByText(/may earn a commission/)).toBeVisible();
  });

  test("shop pages contain no links that leave the site and make no external requests", async ({ page, guard }) => {
    for (const path of ["/shop", "/shop/clear-spring", "/shop/clear-spring?category=accessories", "/shop/warm-autumn/product/fx-tote"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      const hrefs = await page.locator("main a[href]").evaluateAll((links) => links.map((a) => (a as HTMLAnchorElement).href));
      for (const href of hrefs) expect(new URL(href).origin, `${path} → ${href}`).toBe(new URL(page.url()).origin);
    }
    expect(guard.externalRequests).toEqual([]);
  });
});

test.describe("shop: states", () => {
  test("empty state", async ({ page }) => {
    await page.goto("/shop/soft-summer?category=tops&state=empty");
    await expect(page.getByText("No tops in Soft Summer colors yet")).toBeVisible();
    await page.getByRole("link", { name: "See all Soft Summer clothing" }).click();
    await expect(page).toHaveURL(/\/shop\/soft-summer$/);
  });

  test("error state offers a retry", async ({ page }) => {
    await page.goto("/shop/soft-summer?state=error");
    await expect(page.getByRole("alert").filter({ hasText: "Products couldn’t load" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Try again" })).toBeVisible();
    await expect(page.getByRole("main").getByRole("link", { name: "Palette guides" })).toHaveAttribute("href", "/palettes");
  });
});

test.describe("shop: mobile and accessibility", () => {
  test("no horizontal page overflow on a phone; categories scroll instead", async ({ page }) => {
    await page.setViewportSize(phone);
    for (const path of ["/shop", "/shop/deep-winter", "/shop/deep-winter/product/fx-wool-coat"]) {
      await page.goto(path);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
    await page.goto("/shop/deep-winter");
    const categoryList = page.getByRole("navigation", { name: "Clothing categories" });
    const scrolls = await categoryList.evaluate((nav) => nav.scrollWidth > nav.clientWidth);
    expect(scrolls).toBe(true);
  });

  test("on a phone the category row scrolls inside its own box, not the page", async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto("/shop/deep-winter");
    const nav = page.getByRole("navigation", { name: "Clothing categories" });
    await nav.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
    const box = await nav.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return { left: r.left, right: r.right, scrolled: el.scrollLeft > 0 };
    });
    expect(box.scrolled).toBe(true);
    expect(box.left).toBeGreaterThanOrEqual(0);
    expect(box.right).toBeLessThanOrEqual(phone.width);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow).toBeLessThanOrEqual(0);
  });

  test("404 pages have no horizontal overflow on small phones", async ({ page }) => {
    for (const width of [320, 390]) {
      await page.setViewportSize({ width, height: 800 });
      for (const path of ["/shop/autumn", "/shop/warm-autumn/product/fx-nope"]) {
        expect((await page.goto(path))?.status()).toBe(404);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, `${width} ${path}`).toBeLessThanOrEqual(0);
      }
    }
  });

  test("touch targets for navigation are at least 44px tall", async ({ page }) => {
    await page.setViewportSize(phone);
    await page.goto("/shop/light-summer");
    for (const name of ["All", "Tops", "Light Spring"]) {
      const box = await page.getByRole("link", { name, exact: true }).first().boundingBox();
      expect(box!.height, name).toBeGreaterThanOrEqual(44);
    }
  });

  const tags = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];
  const pages = [
    "/shop",
    "/shop/warm-autumn",
    "/shop/cool-winter?category=knitwear",
    "/shop/warm-autumn/product/fx-merino-crew",
    "/shop/cool-winter/product/fx-rust-stitch-cardigan?colour=fx-rust-stitch-cardigan--rust",
    "/shop/soft-summer?state=empty",
    "/shop/soft-summer?state=error",
  ];
  for (const viewport of [{ name: "desktop", width: 1280, height: 900 }, { name: "phone", ...phone }]) {
    for (const path of pages) {
      test(`axe: ${path} (${viewport.name})`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(path);
        await page.waitForLoadState("networkidle");
        const results = await new AxeBuilder({ page }).withTags(tags).analyze();
        expect(results.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`)).toEqual([]);
      });
    }
  }
});
