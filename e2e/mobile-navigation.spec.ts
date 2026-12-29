import { expect, tabKey, test } from "./test";

test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

test.describe("mobile navigation", () => {
  test.beforeEach(async ({ page }) => {
    await page.goto("/");
  });

  test("hides the desktop links and shows a closed menu button", async ({ page }) => {
    const banner = page.getByRole("banner");

    await expect(banner.getByRole("link", { name: "Palette Guides", exact: true })).toBeHidden();
    await expect(banner.getByRole("button", { name: "Open menu" })).toHaveAttribute(
      "aria-expanded",
      "false",
    );
    await expect(page.getByRole("navigation", { name: "Mobile" })).toHaveCount(0);
  });

  test("opens, locks scrolling and closes with Escape", async ({ page }) => {
    const toggle = page.getByRole("button", { name: "Open menu" });
    await toggle.click();

    const menu = page.getByRole("navigation", { name: "Mobile" });
    await expect(menu).toBeVisible();
    await expect(page.getByRole("banner").getByRole("button", { name: "Close menu" }).last())
      .toHaveAttribute("aria-expanded", "true");
    await expect(page.locator("body")).toHaveCSS("overflow", "hidden");

    for (const name of ["Palette Guides", "Color Studio", "FAQ", "Find Your Season"]) {
      await expect(menu.getByRole("link", { name, exact: true })).toBeVisible();
    }

    await page.keyboard.press("Escape");
    await expect(menu).toHaveCount(0);
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
  });

  test("shows the main button's label in white on ink", async ({ page }) => {
    await page.getByRole("button", { name: "Open menu" }).click();
    const link = page
      .getByRole("navigation", { name: "Mobile" })
      .getByRole("link", { name: "Find Your Season", exact: true });
    await expect(link).toHaveCSS("background-color", "rgb(32, 30, 28)");
    await expect(link).toHaveCSS("color", "rgb(255, 255, 255)");
  });

  test("cycles focus inside the menu in both directions and restores it", async ({ page, browserName }) => {
    const toggle = page.locator("header button[aria-controls]");
    await toggle.focus();
    await page.keyboard.press("Enter");
    const menu = page.getByRole("navigation", { name: "Mobile" });
    await expect(menu).toBeVisible();
    await expect(page.locator("main")).toHaveJSProperty("inert", true);
    const tab = tabKey(browserName);
    for (const link of await menu.getByRole("link").all()) {
      await page.keyboard.press(tab);
      await expect(link).toBeFocused();
    }
    await page.keyboard.press(tab);
    await expect(page.getByRole("banner").getByRole("link", { name: "LOOK PALETTE" })).toBeFocused();
    await page.keyboard.press(`Shift+${tab}`);
    await expect(menu.getByRole("link").last()).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(toggle).toBeFocused();
    await expect(page.locator("main")).toHaveJSProperty("inert", false);
  });

  test("rotation across the desktop breakpoint releases the page", async ({ page }) => {
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.locator("body")).toHaveCSS("overflow", "hidden");
    await page.setViewportSize({ width: 1100, height: 768 });
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
    await expect(page.getByRole("banner").getByRole("link", { name: "Find Your Season" })).toBeFocused();
    await page.setViewportSize({ width: 390, height: 844 });
    await expect(page.getByRole("button", { name: "Open menu" })).toHaveAttribute("aria-expanded", "false");
  });

  test("closes when the backdrop is tapped", async ({ page }) => {
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("navigation", { name: "Mobile" })).toBeVisible();

    // The backdrop is the full-screen "Close menu" button behind the menu.
    await page.mouse.click(200, 800);
    await expect(page.getByRole("button", { name: "Open menu" })).toBeFocused();
    await expect(page.getByRole("navigation", { name: "Mobile" })).toHaveCount(0);
  });

  test("navigates and closes after choosing a link", async ({ page }) => {
    await page.getByRole("button", { name: "Open menu" }).click();
    await page
      .getByRole("navigation", { name: "Mobile" })
      .getByRole("link", { name: "Palette Guides", exact: true })
      .click();

    await expect(page).toHaveURL("/palettes");
    await expect(page.getByRole("navigation", { name: "Mobile" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Open menu" })).toBeVisible();
  });

  test("the page does not scroll horizontally", async ({ page }) => {
    for (const path of ["/", "/palettes", "/palettes/soft-autumn", "/tools/color-picker", "/blog", "/blog/how-seasonal-color-analysis-works"]) {
      await page.goto(path);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow, path).toBeLessThanOrEqual(0);
    }
  });
});
