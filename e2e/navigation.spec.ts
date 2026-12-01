import { expect, paletteSlugs, test } from "./test";

test.describe("homepage and navigation", () => {
  test("homepage renders its hero and palette library", async ({ page }) => {
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("Look Palette");
    await expect(
      page.getByRole("heading", { level: 1, name: "Discover the colors that look best on you" }),
    ).toBeVisible();

    for (const [slug] of paletteSlugs) {
      await expect(page.locator(`main a[href="/palettes/${slug}"]`).first()).toBeAttached();
    }
  });

  const headerLinks = [
    ["Color Analysis", "/tools/seasonal-color-analysis"],
    ["Palettes", "/palettes"],
    ["Color Picker", "/tools/color-picker"],
  ] as const;

  for (const [label, path] of headerLinks) {
    test(`desktop header links to ${label}`, async ({ page }) => {
      await page.goto("/");
      await page.getByRole("banner").getByRole("link", { name: label, exact: true }).click();

      await expect(page).toHaveURL(path);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    });
  }

  test("logo returns to the homepage", async ({ page }) => {
    await page.goto("/palettes");
    await page.getByRole("banner").getByRole("link", { name: "LOOK PALETTE" }).click();

    await expect(page).toHaveURL("/");
  });

  test("footer links reach every footer page", async ({ page }) => {
    await page.goto("/");
    const footer = page.getByRole("contentinfo");
    const hrefs = await footer
      .locator('a[href^="/"]')
      .evaluateAll((links) => links.map((link) => link.getAttribute("href")));

    expect(new Set(hrefs)).toEqual(
      new Set([
        "/",
        "/tools/seasonal-color-analysis",
        "/palettes",
        "/tools/color-picker",
        "/about",
        "/faq",
        "/contact",
        "/privacy-policy",
        "/terms-and-conditions",
      ]),
    );

    await footer.getByRole("link", { name: "FAQ" }).click();
    await expect(page).toHaveURL("/faq");
  });
});
