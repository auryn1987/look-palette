import { expect, test } from "./test";

test.use({
  launchOptions: { firefoxUserPrefs: { "font.size.variable.x-western": 32 } },
  reducedMotion: "reduce",
});

test.describe("double browser text size", () => {
  test.skip(({ browserName }) => browserName !== "firefox", "Uses Firefox browser font preferences");

  for (const width of [375, 768]) {
    test(`content and controls reflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: width === 375 ? 812 : 1024 });
      for (const path of [
        "/", "/palettes", "/palettes/soft-summer?from=assessment",
        "/tools/color-picker", "/tools/seasonal-color-analysis/quiz?mode=quick",
        "/blog/how-seasonal-color-analysis-works", "/dashboard",
      ]) {
        await page.goto(path);
        await expect(page.locator("body")).toHaveCSS("font-size", "32px");
        if (path.includes("from=assessment")) {
          await expect(page.getByRole("button", { name: /^Dismiss/ })).toBeVisible();
          const labels = page.locator("[data-audit=palette] li p");
          await expect(labels).toHaveCount(64);
          expect(await labels.evaluateAll((nodes) => nodes.every((node) =>
            node.scrollWidth <= node.clientWidth + 1 && node.clientHeight <= 32,
          ))).toBe(true);
        }
        if (path.includes("mode=quick")) {
          await expect(page.locator(".quiz-actions")).toHaveCSS("position", "static");
          if (width === 375) await expect(page.locator(".site-header")).not.toHaveCSS("position", "sticky");
          await expect(page.locator("form h2")).toBeInViewport({ ratio: 1 });
        }
        if (path === "/") {
          const names = page.locator("#choose-your-season article :is(h3,.eyebrow)");
          await expect(names).toHaveCount(24);
          expect(await names.evaluateAll((nodes) => nodes.every((node) =>
            node.scrollWidth <= node.clientWidth + 1,
          ))).toBe(true);
        }
        expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBe(0);
      }
    });
  }
});
