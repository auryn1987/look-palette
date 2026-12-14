import path from "node:path";
import type { Page } from "@playwright/test";
import { canonical, quick } from "../tests/assessment/fixtures";
import { answerUntilResult, resultHeading } from "./quiz";
import { expect, test } from "./test";

/*
 * T14.6 (owner decision D8): compatibility of the staging-only report-only
 * Content-Security-Policy (worker/security-headers.mjs). Only a Cloudflare
 * staging-target Worker sends it, so run this against one:
 *
 *   LOOK_PALETTE_ENV=preview LOOK_PALETTE_SHOP_PREVIEW=1 npm run build:cloudflare
 *   node_modules/.bin/vite preview --port 3201
 *   E2E_BASE_URL=http://localhost:3201 npx playwright test e2e/csp.spec.ts
 *
 * Everywhere else (the default `next start` server, production) the header
 * is absent and every test here is skipped.
 */

type Violation = { directive: string; blocked: string; source: string };

declare global {
  interface Window {
    __cspViolations?: Violation[];
  }
}

async function recordViolations(page: Page) {
  await page.addInitScript(() => {
    window.__cspViolations = [];
    document.addEventListener("securitypolicyviolation", (event) => {
      window.__cspViolations!.push({
        directive: event.effectiveDirective,
        blocked: event.blockedURI,
        source: `${event.sourceFile}:${event.lineNumber}`,
      });
    });
  });
}

async function violations(page: Page) {
  return page.evaluate(() => window.__cspViolations ?? []);
}

test.describe("staging report-only CSP", () => {
  test.beforeEach(async ({ page, request }) => {
    const response = await request.get("/");
    test.skip(!response.headers()["content-security-policy-report-only"], "no report-only CSP on this server");
    await recordViolations(page);
  });

  const pages = [
    "/",
    "/about",
    "/contact",
    "/faq",
    "/palettes",
    "/palettes/soft-autumn",
    "/tools",
    "/tools/seasonal-color-analysis",
    "/blog",
    "/blog/how-seasonal-color-analysis-works",
    "/privacy-policy",
    "/terms-and-conditions",
    "/shop",
    "/shop/warm-autumn",
    "/newsletter",
    "/smoke-test-route-that-does-not-exist",
  ];

  for (const route of pages) {
    test(`${route} loads without violations`, async ({ page }) => {
      await page.goto(route);
      // Let lazy images and client navigation prefetches run.
      await page.mouse.wheel(0, 20_000);
      await page.waitForLoadState("networkidle");
      expect(await violations(page)).toEqual([]);
    });
  }

  test("detects a violation (control for the tests above)", async ({ page }) => {
    await page.goto("/about");
    await page.evaluate(() => {
      const image = document.createElement("img");
      image.src = "https://third-party.invalid/pixel.gif";
      document.body.append(image);
    });
    await expect.poll(() => violations(page)).toContainEqual(
      expect.objectContaining({ directive: "img-src", blocked: "https://third-party.invalid/pixel.gif" }),
    );
  });

  test("the assessment runs to a result without violations", async ({ page }) => {
    await page.goto("/tools/seasonal-color-analysis");
    await page.getByRole("link", { name: "Quick: 7 questions" }).click();
    await answerUntilResult(page, quick(canonical["soft-summer"]));
    await expect(await resultHeading(page)).toHaveText("Your suggested season: Soft Summer");
    expect(await violations(page)).toEqual([]);
  });

  test("the color picker samples an uploaded image without violations", async ({ page }) => {
    await page.goto("/tools/color-picker");
    await page.getByLabel("Upload image").setInputFiles(path.join(import.meta.dirname, "fixtures", "red-blue.png"));
    const canvas = page.getByRole("application", { name: "Image color sampler" }).locator("canvas");
    await expect.poll(() => canvas.evaluate((node: HTMLCanvasElement) => node.width)).toBe(200);
    const box = (await canvas.boundingBox())!;
    await canvas.click({ position: { x: box.width * 0.25, y: box.height / 2 } });
    expect(await violations(page)).toEqual([]);
  });
});
