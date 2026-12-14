import { expect, test, webkitCancelledPrefetch } from "./test";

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

  test("the cancelled-prefetch pattern covers links with a query string, and nothing broader", () => {
    const report = (url: string) => `Fetch API cannot load ${url} due to access control checks.`;
    expect(webkitCancelledPrefetch.exec(report("http://localhost:3100/palettes?_rsc=abc123"))?.[1]).toBe("http://localhost:3100/palettes");
    expect(webkitCancelledPrefetch.exec(report("http://localhost:3100/shop/x?category=tops&_rsc=abc-12"))?.[1]).toBe("http://localhost:3100/shop/x");
    expect(webkitCancelledPrefetch.test(report("http://localhost:3100/shop/x?category=tops"))).toBe(false);
    expect(webkitCancelledPrefetch.test(report("http://localhost:3100/shop/x?a=1 b&_rsc=abc"))).toBe(false);
    expect(webkitCancelledPrefetch.test("Fetch API cannot load http://localhost:3100/x?_rsc=abc due to something else.")).toBe(false);
  });
});
