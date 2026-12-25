import type { Page } from "@playwright/test";
import { getPaletteColors, getPaletteDetail } from "@/lib/site-data";
import { expect, paletteSlugs, test } from "./test";

/** The hex codes shown under each swatch of a labelled grid, in order. */
const shownHexes = (page: Page, label: string) =>
  page.getByRole("list", { name: label, exact: true }).locator("li p").allInnerTexts();
const upper = (colors: readonly string[]) => colors.map((color) => color.toUpperCase());

test.describe("seasonal palette routes", () => {
  test("the palettes index links to all 12 seasons", async ({ page }) => {
    await page.goto("/palettes");
    await expect(page.getByText(/AI-generated illustrations/)).toBeVisible();

    for (const [slug] of paletteSlugs) {
      await expect(page.locator(`main a[href="/palettes/${slug}"]`).first()).toBeAttached();
    }
  });

  for (const [slug, name] of paletteSlugs) {
    test(`/palettes/${slug} renders ${name}`, async ({ page }) => {
      const response = await page.goto(`/palettes/${slug}`);

      expect(response?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
      await expect(page).toHaveTitle(new RegExp(name));
      const hair = page.getByRole("region", { name: "Hair", exact: true });
      await expect(hair.getByText(/AI-generated illustrations/)).toBeVisible();
      await expect(hair).toContainText("Use your natural hair color for the self-assessment");
      const strip = page.locator("main header [aria-hidden=true] > span[style]");
      const colors = await strip.evaluateAll((nodes) => nodes.map((node) => getComputedStyle(node).backgroundColor));
      expect(colors).toEqual(getPaletteDetail(slug)!.bestColors.map((hex) => {
        const rgb = Number.parseInt(hex.slice(1), 16);
        return `rgb(${rgb >> 16}, ${(rgb >> 8) & 255}, ${rgb & 255})`;
      }));
      // Swatches render, i.e. the palette data loaded.
      await expect(page.locator("main [style*='background']").first()).toBeAttached();
    });

    // Colour accuracy: every swatch section shows exactly the palette data,
    // in order, painted with the same value it is labelled with.
    test(`/palettes/${slug} shows the exact ${name} colors`, async ({ page }) => {
      const detail = getPaletteDetail(slug)!;
      await page.goto(`/palettes/${slug}`);

      expect(await shownHexes(page, `${name} palette, 64 colors`)).toEqual(upper(getPaletteColors(name, 64)));
      await page.getByLabel("Palette size").selectOption("16");
      expect(await shownHexes(page, `${name} palette, 16 colors`)).toEqual(upper(getPaletteColors(name, 16)));
      expect(await shownHexes(page, `Best colors for ${name}`)).toEqual(upper(detail.bestColors));
      expect(await shownHexes(page, `Best neutrals for ${name}`)).toEqual(upper(detail.bestNeutrals));
      expect(await shownHexes(page, `Colors to avoid for ${name}, ${detail.worstColors.length} colors`)).toEqual(
        upper(detail.worstColors),
      );
      expect(
        await page.getByRole("list", { name: `${name} skin tones` }).locator("li").allTextContents(),
      ).toEqual([...detail.skin]);

      // Painted colour = labelled colour, at full opacity, with no filter.
      const mismatches = await page.locator("main ul li").evaluateAll((items) =>
        items.flatMap((item) => {
          const swatch = item.querySelector<HTMLElement>("[style*='background']") ?? (item.matches("[style*='background']") ? (item as HTMLElement) : null);
          const label = item.textContent?.trim();
          if (!swatch || !label?.startsWith("#")) return [];
          const toRgb = (hex: string) => {
            const value = Number.parseInt(hex.slice(1), 16);
            return `rgb(${(value >> 16) & 255}, ${(value >> 8) & 255}, ${value & 255})`;
          };
          const style = getComputedStyle(swatch);
          let opacity = 1;
          for (let node: Element | null = swatch; node; node = node.parentElement) {
            opacity *= Number(getComputedStyle(node).opacity);
          }
          const ok = style.backgroundColor === toRgb(label) && opacity === 1 && style.filter === "none";
          return ok ? [] : [`${label}: ${style.backgroundColor}, opacity ${opacity}, filter ${style.filter}`];
        }),
      );
      expect(mismatches).toEqual([]);
    });
  }
});
