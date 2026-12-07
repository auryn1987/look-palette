import type { Page } from "@playwright/test";
import { expect, test } from "./test";

const quiz = "/tools/seasonal-color-analysis/quiz";
const blockedHeading = "The self-assessment can't start privately";

/** Counts full document loads (a reload can cancel a load event, so count requests). */
function countDocuments(page: Page) {
  const counter = { value: 0 };
  page.on("request", (request) => {
    if (request.resourceType() === "document") counter.value++;
  });
  return counter;
}

/** Marks the current document so a later check can tell whether it was replaced. */
async function markDocument(page: Page) {
  await page.evaluate(() => ((window as unknown as { marker: boolean }).marker = true));
}

async function sameDocument(page: Page) {
  return page.evaluate(() => "marker" in window);
}

test.describe("tracker-free self-assessment", () => {
  test("a direct visit renders without reloading", async ({ page }) => {
    const documents = countDocuments(page);
    await page.goto(`${quiz}?mode=quick`);
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect(documents.value).toBe(1);
  });

  test("a client-side arrival from another page starts a fresh document, even before any tracker has loaded", async ({ page }) => {
    // The test server loads no analytics at all, so this proves the reload
    // does not depend on tracker globals being present yet.
    const documents = countDocuments(page);
    await page.goto("/tools");
    await markDocument(page);
    await page.evaluate((href) => (window as unknown as { next: { router: { push: (h: string) => void } } }).next.router.push(href), `${quiz}?mode=quick`);

    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect(await sameDocument(page)).toBe(false);
    await expect.poll(() => documents.value).toBe(2);
  });

  test("fails closed, without a reload loop, when a fresh document already has trackers", async ({ page }) => {
    await page.addInitScript(() => {
      (window as unknown as { gtag: () => void }).gtag = () => {};
    });
    const documents = countDocuments(page);
    await page.goto(`${quiz}?mode=quick`);

    await expect(page.getByRole("alert").getByRole("heading", { name: blockedHeading })).toBeVisible();
    await expect(page.locator('input[type="radio"]')).toHaveCount(0);
    await page.waitForTimeout(500);
    expect(documents.value).toBe(1);
  });

  test("hides the questions if a tracker script is added after they render", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await page.locator('label[for="hair_colour-copper"]').click();

    await page.evaluate(() => {
      const script = document.createElement("script");
      script.src = "https://www.clarity.ms/tag/test";
      document.head.append(script);
    });

    await expect(page.getByRole("heading", { name: blockedHeading })).toBeVisible();
    await expect(page.locator('input[type="radio"]')).toHaveCount(0);
  });

  test("leaving the quiz by a link is a full page load (mouse and keyboard)", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await markDocument(page);
    await page.getByRole("link", { name: "I already know my season" }).click();
    await expect(page).toHaveURL(/seasonal-color-analysis#choose-your-season$/);
    expect(await sameDocument(page)).toBe(false);

    await page.goto(`${quiz}?mode=quick`);
    await markDocument(page);
    const palettes = page.getByRole("banner").getByRole("link", { name: "Palette Guides" }).first();
    await palettes.focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL("/palettes");
    expect(await sameDocument(page)).toBe(false);
  });

  test("Back and Forward around the quiz always land in a clean document", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await page.getByRole("link", { name: "I already know my season" }).click();
    await expect(page).toHaveURL(/#choose-your-season$/);

    await page.goBack();
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    await expect(page.getByRole("heading", { name: blockedHeading })).toHaveCount(0);

    await page.goForward();
    await expect(page).toHaveURL(/#choose-your-season$/);
    await page.goBack();
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
  });

  test("the landing page enters the quiz with a full page load", async ({ page }) => {
    await page.goto("/tools/seasonal-color-analysis");
    await markDocument(page);
    await page.getByRole("link", { name: "Quick: 7 questions" }).click();
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect(await sameDocument(page)).toBe(false);
  });

  test("in-page links within the quiz keep working without leaving", async ({ page }) => {
    const documents = countDocuments(page);
    await page.goto(quiz);
    await page.getByRole("button", { name: /Quick/ }).first().click();
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect(documents.value).toBe(1);
  });
});
