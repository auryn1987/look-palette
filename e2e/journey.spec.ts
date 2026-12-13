import { expect, test } from "./test";

test.describe("discovery and shortcuts", () => {
  test.use({ reducedMotion: "reduce" });

  test("both home actions fit and each tool card opens from its image", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/");
    for (const name of ["Choose my season", "Take the free assessment"]) {
      await expect(page.getByRole("link", { name, exact: true })).toBeInViewport({ ratio: 1 });
    }
    for (const path of ["/tools/color-picker", "/tools/seasonal-color-analysis"]) {
      await page.goto("/tools");
      const card = page.locator("main .card").filter({ has: page.locator(`a[href="${path}"]`) });
      await expect(card.locator("a")).toHaveCount(1);
      await card.click({ position: { x: 50, y: 50 } });
      await expect(page).toHaveURL(path);
    }
  });

  test("guide shortcuts clear the header and keep the selected palette", async ({ page }) => {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto("/palettes/light-spring");
    await page.getByLabel("Palette size").selectOption("24");
    const shortcuts = page.getByRole("navigation", { name: "Palette shortcuts" });
    await expect(shortcuts.getByRole("link")).toHaveCount(4);
    for (const link of await shortcuts.getByRole("link").all()) {
      const target = page.locator((await link.getAttribute("href"))!);
      await link.click();
      await expect(target).toBeFocused();
      await expect.poll(async () => (await target.boundingBox())!.y).toBeGreaterThanOrEqual(69);
      await expect(page.getByLabel("Palette size")).toHaveValue("24");
    }
  });

  test("FAQ topics jump to readable questions", async ({ page }) => {
    await page.goto("/faq");
    const topics = page.getByRole("navigation", { name: "FAQ topics" });
    await topics.getByRole("link", { name: "Privacy" }).click();
    await expect(page.getByRole("heading", { name: "What happens to my answers?" })).toBeFocused();
  });
});
