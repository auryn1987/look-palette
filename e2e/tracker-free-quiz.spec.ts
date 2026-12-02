import { expect, test } from "./test";

const quiz = "/tools/seasonal-color-analysis/quiz";

test.describe("tracker-free self-assessment", () => {
  test("reloads once into a clean document when analytics globals are present", async ({ page }) => {
    // Simulate arriving from a page that loaded analytics: the globals exist
    // in the first document only.
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("stubbed")) {
        sessionStorage.setItem("stubbed", "1");
        (window as unknown as { gtag: () => void }).gtag = () => {};
      }
    });
    let loads = 0;
    page.on("request", (request) => {
      if (request.resourceType() === "document") loads++;
    });

    await page.goto(`${quiz}?mode=quick`);
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect(await page.evaluate(() => "gtag" in window)).toBe(false);
    await expect.poll(() => loads).toBe(2);
  });

  test("does not reload a clean document", async ({ page }) => {
    let loads = 0;
    page.on("request", (request) => {
      if (request.resourceType() === "document") loads++;
    });
    await page.goto(`${quiz}?mode=quick`);
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect(loads).toBe(1);
  });

  test("the landing page enters the quiz with a full page load", async ({ page }) => {
    await page.goto("/tools/seasonal-color-analysis");
    await page.evaluate(() => ((window as unknown as { marker: boolean }).marker = true));
    await page.getByRole("link", { name: "Quick: 7 questions" }).click();
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
    expect(await page.evaluate(() => "marker" in window)).toBe(false);
  });
});
