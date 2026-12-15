import { expect, paletteSlugs, test } from "./test";

test.describe("homepage and navigation", () => {
  test("homepage renders its hero and palette library", async ({ page }) => {
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("Look Palette: Seasonal Color Palettes and Free Color Analysis");
    await expect(
      page.getByRole("heading", { level: 1, name: "Discover the colors that look best on you" }),
    ).toBeVisible();

    for (const [slug] of paletteSlugs) {
      await expect(page.locator(`main a[href="/palettes/${slug}"]`).first()).toBeAttached();
    }
  });

  test("homepage offers both ways to start, with no email or account", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("main > div > section").first();

    const known = hero.getByRole("region", { name: "I know my season" });
    await expect(known).toBeVisible();
    await known.getByRole("link", { name: "Choose my season" }).click();
    await expect(page).toHaveURL("/#choose-your-season");
    await expect(page.getByRole("heading", { level: 2, name: "Choose your season" })).toBeInViewport();

    const find = hero.getByRole("region", { name: "Find my season" });
    await expect(find).toContainText("free self-assessment, available now");
    await expect(find).toContainText("No photo needed");
    await expect(find.getByRole("link", { name: "Take the free assessment" })).toHaveAttribute(
      "href",
      "/tools/seasonal-color-analysis/quiz",
    );

    // Neither path asks for an email address before it starts.
    await expect(hero.locator("input")).toHaveCount(0);
  });

  test("a known season opens its palette guide from the homepage in one step", async ({ page }) => {
    await page.goto("/#choose-your-season");
    await page
      .getByRole("region", { name: "Choose your season" })
      .getByRole("link", { name: /Deep Winter/ })
      .click();

    await expect(page).toHaveURL("/palettes/deep-winter");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Deep Winter");
  });

  test("the homepage separates what is available now from upcoming shopping", async ({ page }) => {
    await page.goto("/");
    const main = page.getByRole("main");

    await expect(main.getByRole("region", { name: "Available now" })).toContainText(
      "doesn't work out your season",
    );
    const upcoming = main.getByRole("region", { name: "Shopping for your palette is coming" });
    await expect(upcoming).toContainText("It isn't available yet.");
    await expect(upcoming).toContainText("Optional");
    await expect(main).not.toContainText(/early access/i);
    // The header's "Shop" item exists only in preview builds; page content never links there yet.
    await expect(main.locator('a[href^="/shop"]')).toHaveCount(0);
  });

  const headerLinks = [
    ["Find Your Season", "/tools/seasonal-color-analysis"],
    ["Palette Guides", "/palettes"],
    ["Color Picker", "/tools/color-picker"],
    ["FAQ", "/faq"],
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
    // The blog is linked only where it has articles to show: drafts on local
    // builds and staging, published articles in production.
    await page.goto("/blog");
    const blogHasArticles = (await page.getByRole("main").getByRole("article").count()) > 0;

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
        ...(blogHasArticles ? ["/blog"] : []),
      ]),
    );

    await footer.getByRole("link", { name: "FAQ" }).click();
    await expect(page).toHaveURL("/faq");
  });
});
