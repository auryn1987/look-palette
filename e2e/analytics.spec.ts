import { analyticsHosts, expect, test } from "./test";

// The server under test is not a Vercel production deployment, so
// shouldLoadAnalytics() is false. These tests prove that holds in the browser.
const pages = ["/", "/palettes", "/palettes/deep-winter", "/tools/color-picker", "/faq"];

for (const path of pages) {
  test(`${path} loads no analytics and calls no third parties`, async ({ page, guard }) => {
    await page.goto(path);
    await page.waitForLoadState("networkidle");

    const scriptSources = await page
      .locator("script[src]")
      .evaluateAll((scripts) => scripts.map((script) => script.getAttribute("src") ?? ""));
    const html = await page.content();

    for (const host of analyticsHosts) {
      expect(scriptSources.filter((src) => src.includes(host)), host).toEqual([]);
    }
    expect(html).not.toMatch(/c5fd904e23084777ab0609d954bbe2a0|G-VH7XSDP7VY|yb7mjs8mzh|930663906200948/);
    expect(
      await page.evaluate(() => ({
        beacon: typeof (window as { __cfBeacon?: unknown }).__cfBeacon,
        gtag: typeof (window as { gtag?: unknown }).gtag,
        clarity: typeof (window as { clarity?: unknown }).clarity,
        fbq: typeof (window as { fbq?: unknown }).fbq,
      })),
    ).toEqual({ beacon: "undefined", gtag: "undefined", clarity: "undefined", fbq: "undefined" });
    expect(guard.externalRequests).toEqual([]);
  });
}
