import type { Page } from "@playwright/test";
import { expect, paletteSlugs, test } from "./test";

// DESIGN.md: swatch grids 4/6/8 columns, image grids 2/3/(3–4), the palette
// on the first or second screen, no horizontal page scroll.
const breakpoints = [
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

        // The palette starts on the first or second screen.
        const paletteTop = await page.locator("[data-audit=palette]").evaluate((el) => el.getBoundingClientRect().top + window.scrollY);
        expect(paletteTop).toBeLessThan(viewport.height * 2);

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
      });
    }
  }
});
