import { expect, paletteSlugs, test } from "./test";

test.describe("homepage and navigation", () => {
  test("homepage renders its hero and palette library", async ({ page }) => {
    const response = await page.goto("/");

    expect(response?.status()).toBe(200);
    await expect(page).toHaveTitle("Look Palette: Seasonal Color Palettes and Free Color Analysis");
    await expect(
      page.getByRole("heading", { level: 1, name: "Your colors. Your wardrobe." }),
    ).toBeVisible();

    for (const [slug] of paletteSlugs) {
      await expect(page.locator(`main a[href="/palettes/${slug}"]`).first()).toBeAttached();
    }
  });

  test("homepage offers both ways to start, with no email or account", async ({ page }) => {
    await page.goto("/");
    const hero = page.locator("main > div > section").first();

    await hero.getByRole("link", { name: "I know my season" }).click();
    await expect(page).toHaveURL("/#choose-your-season");
    await expect(page.getByRole("heading", { level: 2, name: "Explore by season" })).toBeInViewport();

    await expect(hero).toContainText("No photo, account or email needed");
    await expect(hero.getByRole("link", { name: "Find my season" })).toHaveAttribute(
      "href",
      "/tools/seasonal-color-analysis/quiz",
    );

    // Neither path asks for an email address before it starts.
    await expect(hero.locator("input")).toHaveCount(0);
  });

  test("a known season opens its palette guide from the homepage in one step", async ({ page }) => {
    await page.goto("/#choose-your-season");
    await page
      .getByRole("region", { name: "Explore by season" })
      .getByRole("link", { name: /Deep Winter/ })
      .click();

    await expect(page).toHaveURL("/palettes/deep-winter");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("Deep Winter");
  });

  test("the homepage separates what is available now from upcoming shopping", async ({ page }) => {
    await page.goto("/");
    const main = page.getByRole("main");

    await expect(main.getByRole("region", { name: "Is it in your palette?" }).getByRole("link", { name: /Use your own photo/ })).toHaveAttribute("href", "/tools/color-picker#compare");
    const upcoming = main.getByRole("region", { name: "Shop your colors soon." });
    await expect(upcoming.locator('input[type="email"]')).toBeVisible();
    await expect(upcoming).toContainText("only to tell you once");
    await expect(main).not.toContainText(/early access/i);
    // The header's "Shop" item exists only in preview builds; page content never links there yet.
    await expect(main.locator('a[href^="/shop"]')).toHaveCount(0);
  });

  const headerLinks = [
    ["Find Your Season", "/tools/seasonal-color-analysis"],
    ["Palette Guides", "/palettes"],
    ["Color Studio", "/tools/color-picker"],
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

  test("the copyright year is current on a page built in an earlier year", async ({ page }) => {
    await page.clock.setFixedTime(new Date("2031-06-15T12:00:00Z"));
    await page.goto("/about");
    await expect(page.getByRole("contentinfo")).toContainText("© 2031 Look Palette");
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

test("Quick view saves locally, updates Color Studio and restores keyboard focus", async ({ page }) => {
  await page.goto("/");
  const trigger = page.getByRole("button", { name: "Quick view of Soft Summer palette" });
  await trigger.focus();
  await page.keyboard.press("Enter");
  const dialog = page.getByRole("dialog", { name: "Soft Summer" });
  await expect(dialog.getByRole("button", { name: /Show color/ })).toHaveCount(16);
  await expect(dialog).toContainText("Saves only on this device.");
  await dialog.getByRole("button", { name: "Save my palette" }).click();
  await expect(trigger).toBeFocused();
  await page.reload();
  await expect(page.locator("#studio select")).toHaveValue("soft-summer");
  await page.getByRole("banner").getByRole("button", { name: "Soft Summer" }).click();
  await expect(dialog).toContainText("Saved only on this device. You can remove it here.");
  await dialog.getByRole("button", { name: "Remove saved palette" }).click();
  await expect(page.locator("#studio select")).toHaveValue("light-spring");
  await page.getByRole("button", { name: "Sample dusty blue shirt" }).click();
  await page.locator("#studio select").selectOption("warm-autumn");
  await expect(page.locator("#studio strong")).toHaveText("Not a close match for Warm Autumn");
});

test("blocked storage leaves a usable in-memory palette", async ({ page }) => {
  await page.addInitScript(() =>
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("Blocked", "SecurityError");
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Quick view of Cool Winter palette" }).click();
  await page.getByRole("button", { name: "Save my palette" }).click();
  await expect(page.getByRole("dialog")).toContainText("Saved for this page only");
  await page.keyboard.press("Escape");
  await expect(page.locator("#studio select")).toHaveValue("cool-winter");
});
