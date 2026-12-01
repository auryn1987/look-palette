import { expect, paletteSlugs, test } from "./test";

test.describe("seasonal palette routes", () => {
  test("the palettes index links to all 12 seasons", async ({ page }) => {
    await page.goto("/palettes");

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
      // Swatches render, i.e. the palette data loaded.
      await expect(page.locator("main [style*='background']").first()).toBeAttached();
    });
  }
});
