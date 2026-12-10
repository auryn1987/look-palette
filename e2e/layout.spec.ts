import type { Page } from "@playwright/test";
import { expect, paletteSlugs, test } from "./test";

// DESIGN.md: swatch grids 4/6/8 columns, image grids 2/3/(3–4), no
// horizontal page scroll. Palette guides go further than the general rule:
// the palette starts on the first screen, even at 320×568.
const breakpoints = [
  { name: "small mobile", width: 320, height: 568, swatches: 4, images: [2] },
  { name: "mobile", width: 375, height: 812, swatches: 4, images: [2] },
  { name: "tablet", width: 768, height: 1024, swatches: 6, images: [3] },
  { name: "desktop", width: 1440, height: 900, swatches: 8, images: [3, 4] },
] as const;

const columns = (page: Page, selector: string) =>
  page.locator(selector).evaluateAll((lists) =>
    lists.map((list) => getComputedStyle(list).gridTemplateColumns.split(" ").length),
  );

test.describe("palette guide layout", () => {
  for (const viewport of breakpoints) {
    for (const [slug, name] of paletteSlugs) {
      test(`${name} at ${viewport.width}px`, async ({ page }) => {
        await page.setViewportSize(viewport);
        await page.goto(`/palettes/${slug}`);

        await expect(page.locator("h1")).toHaveCount(1);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        expect(overflow, "horizontal overflow").toBeLessThanOrEqual(0);

        // The palette starts on the first screen.
        const paletteTop = await page.locator("[data-audit=palette]").evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
        expect(paletteTop).toBeLessThan(viewport.height);

        // Every swatch grid (palette, best, neutrals, avoid) follows 4/6/8.
        const swatchColumns = await columns(page, "main ul[aria-label$='colors'], main ul[aria-label^='Best']");
        expect(swatchColumns).toHaveLength(4);
        expect(swatchColumns.every((count) => count === viewport.swatches), `swatch columns ${swatchColumns}`).toBe(true);

        // Hair, eyes, metals and gemstones: never one image per row.
        const imageColumns = await columns(page, "main section:has(img) > ul");
        expect(imageColumns).toHaveLength(4);
        for (const count of imageColumns) {
          expect(viewport.images as readonly number[]).toContain(count);
        }

        // On desktop every gallery uses the same tile size, whatever its column count.
        if (viewport.name === "desktop") {
          const tileWidths = await page
            .locator("main section:has(img) > ul > li")
            .evaluateAll((items) => items.map((item) => Math.round(item.getBoundingClientRect().width)));
          expect(Math.max(...tileWidths) - Math.min(...tileWidths), `tile widths ${tileWidths}`).toBeLessThanOrEqual(1);
        }
      });
    }
  }
});

// Season cards (DESIGN.md, "Image grids"): all 12 seasons, each card one link
// with nothing else interactive inside, two columns on mobile.
const seasonGrids = [
  { path: "/", grid: "#choose-your-season [data-audit=season-grid]" },
  { path: "/tools/seasonal-color-analysis", grid: "#choose-your-season [data-audit=season-grid]" },
  { path: "/palettes", grid: "[data-audit=season-grid]" },
] as const;

test.describe("season cards", () => {
  for (const { path, grid } of seasonGrids) {
    test(`${path}: 12 single-link cards, in order, two columns on mobile`, async ({ page, browserName }) => {
      await page.setViewportSize({ width: 375, height: 812 });
      await page.goto(path);
      const cards = page.locator(`${grid} article`);
      await expect(cards).toHaveCount(12);

      const focusable = "a[href], button, input, select, textarea, [tabindex]:not([tabindex='-1'])";
      const links = page.locator(`${grid} article a`);
      for (let index = 0; index < paletteSlugs.length; index++) {
        const [slug, name] = paletteSlugs[index];
        await expect(cards.nth(index).locator(focusable)).toHaveCount(1);
        await expect(links.nth(index)).toHaveAttribute("href", `/palettes/${slug}`);
        await expect(links.nth(index)).toHaveAccessibleName(`View the ${name} palette`);
      }

      // Every grid holding the cards has two columns on mobile.
      const gridColumns = await cards.evaluateAll((items) =>
        items.map((item) => getComputedStyle(item.closest("ul, section")!).gridTemplateColumns.split(" ").length),
      );
      expect(gridColumns.every((count) => count === 2), `grid columns ${gridColumns}`).toBe(true);

      // Keyboard: Tab moves from one card's link to the next. (Safari's default
      // Tab skips links; Option+Tab reaches them.)
      await links.first().focus();
      await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
      await expect(links.nth(1)).toBeFocused();

      // The whole card is the link's target, not just the name: click the image area.
      await cards.nth(3).click({ position: { x: 20, y: 20 } });
      await expect(page).toHaveURL(`/palettes/${paletteSlugs[3][0]}`);
    });
  }
});

test.describe("FAQ", () => {
  test("questions are flat, full width on a phone, and use the current season names", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/faq");
    const main = page.getByRole("main");

    await expect(main.getByRole("heading", { level: 1 })).toHaveText("Frequently Asked Questions");
    // The intro appears once (in the header), not again as a section heading.
    await expect(main.getByRole("heading", { level: 2, name: "Frequently Asked Questions" })).toHaveCount(0);
    const questions = main.locator("section[aria-labelledby^='faq-']");
    expect(await questions.count()).toBeGreaterThanOrEqual(15);

    // No boxed questions: the answers span the content width (375 − 2×16).
    const widths = await questions.evaluateAll((sections) => sections.map((section) => section.getBoundingClientRect().width));
    expect(Math.min(...widths)).toBeGreaterThanOrEqual(340);
    const boxed = await questions.evaluateAll((sections) =>
      sections.filter((section) => parseFloat(getComputedStyle(section).borderTopLeftRadius) > 0).length,
    );
    expect(boxed).toBe(0);

    await expect(main).toContainText("Clear Spring (also called Bright Spring)");
    await expect(main).toContainText("Clear Winter (also called Bright Winter)");
  });
});
