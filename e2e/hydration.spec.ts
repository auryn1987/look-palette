import path from "node:path";
import { waitForHydration } from "./hydration";
import { allowClipboard } from "./clipboard";
import { expect, test } from "./test";

const fixture = path.join(import.meta.dirname, "fixtures", "red-blue.png");
const commits = (page: import("@playwright/test").Page) =>
  page.evaluate(() => (window as unknown as { __lookPaletteReactCommits: { commits: number } }).__lookPaletteReactCommits.commits);

async function uploadWorks(page: import("@playwright/test").Page) {
  await page.getByLabel("Upload image").setInputFiles(fixture);
  await expect(page.getByRole("application", { name: "Image color sampler" }).locator("canvas")).toBeVisible();
}

test.describe("hydration readiness (e2e/hydration.ts)", () => {
  test("direct navigation resolves after React has committed", async ({ page }) => {
    await page.goto("/tools/color-picker");
    expect(await commits(page)).toBeGreaterThan(0);
    await uploadWorks(page);
  });

  test("reload waits for the new document to hydrate", async ({ page }) => {
    await page.goto("/tools/color-picker");
    await page.reload();
    expect(await commits(page)).toBeGreaterThan(0);
    await uploadWorks(page);
  });

  test("client-side navigation keeps the hydrated document", async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 900 });
    await page.goto("/");
    await page.evaluate(() => ((window as unknown as { __sameDocument: boolean }).__sameDocument = true));

    await page.getByRole("banner").getByRole("link", { name: "Color Picker", exact: true }).click();
    await expect(page).toHaveURL("/tools/color-picker");
    expect(await page.evaluate(() => (window as unknown as { __sameDocument?: boolean }).__sameDocument)).toBe(true);
    await waitForHydration(page);
    await uploadWorks(page);
  });

  test("full-page navigation from a link can wait explicitly", async ({ page }) => {
    await page.goto("/tools/seasonal-color-analysis");
    // Plain <a>: a new, tracker-free document.
    await page.getByRole("link", { name: "Quick: 7 questions" }).click();
    await expect(page).toHaveURL(/\/quiz\?mode=quick$/);
    await waitForHydration(page);
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
  });

  test("non-HTML responses are not waited on", async ({ page }) => {
    for (const url of ["/robots.txt", "/sitemap.xml", "/api/subscribe"]) {
      const started = Date.now();
      await page.goto(url);
      expect(Date.now() - started, url).toBeLessThan(5_000);
    }
  });
});

/**
 * What a visitor gets when acting the moment the page has loaded, before
 * React may have hydrated. Failures here are product issues (an early tap
 * that is lost), not test timing, and are reported separately.
 */
test.describe("early interaction, without the hydration barrier", () => {
  test.use({ hydrationBarrier: false });

  test("mobile menu opens on an immediate tap", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("navigation", { name: "Mobile" })).toBeVisible();
  });

  test("color picker accepts an immediate upload", async ({ page }) => {
    await page.goto("/tools/color-picker");
    await uploadWorks(page);
  });

  test("palette guide copy link works immediately", async ({ page, context, browserName }) => {
    await allowClipboard(context, browserName);
    await page.goto("/palettes/soft-autumn");
    await page.getByRole("button", { name: "Copy link to the Soft Autumn palette" }).click();
    await expect(page.getByText("Link copied.")).toBeVisible();
  });
});
