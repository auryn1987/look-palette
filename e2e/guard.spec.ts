import { test } from "./test";

// The guard fixture (e2e/test.ts) must keep failing tests on page errors.
// test.fail(): these pass only if the guard fails them.
test.describe("guard", () => {
  test("an uncaught page error fails the test", async ({ page }) => {
    test.fail();
    await page.goto("/faq");
    await page.evaluate(() => setTimeout(() => { throw new Error("deliberate test error"); }));
    await page.waitForTimeout(100);
  });

  test("the WebKit cancelled-prefetch message still fails when no navigation is under way", async ({ page }) => {
    test.fail();
    await page.goto("/faq");
    await page.waitForTimeout(1100);
    await page.evaluate((url) =>
      setTimeout(() => { throw new Error(`Fetch API cannot load ${url}?_rsc=abc123 due to access control checks.`); }),
      new URL("/palettes", page.url()).href,
    );
    await page.waitForTimeout(100);
  });
});
