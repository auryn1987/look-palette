import { test as base, expect } from "@playwright/test";
import { addHydrationBarrier, installHydrationProbe } from "./hydration";

export const paletteSlugs = [
  ["clear-spring", "Clear Spring"],
  ["warm-spring", "Warm Spring"],
  ["light-spring", "Light Spring"],
  ["light-summer", "Light Summer"],
  ["cool-summer", "Cool Summer"],
  ["soft-summer", "Soft Summer"],
  ["soft-autumn", "Soft Autumn"],
  ["warm-autumn", "Warm Autumn"],
  ["deep-autumn", "Deep Autumn"],
  ["deep-winter", "Deep Winter"],
  ["cool-winter", "Cool Winter"],
  ["clear-winter", "Clear Winter"],
] as const;

export const analyticsHosts = [
  "googletagmanager.com",
  "google-analytics.com",
  "clarity.ms",
  "connect.facebook.net",
  "facebook.com",
];

// Routes that write to Convex. Browser tests must never submit them.
const writeRoutes = [
  "/api/subscribe",
  "/api/contact",
  "/api/newsletter/subscribe",
  "/api/newsletter/preferences",
  "/api/newsletter/webhook",
  "/api/newsletter/reconcile",
];

type Guard = { externalRequests: string[] };

/**
 * Every test runs behind a guard that:
 * - blocks any request leaving the site under test, so tests never depend on
 *   third-party services and never send analytics events;
 * - aborts any browser request to a form endpoint, so no test can create
 *   database records;
 * - fails the test on uncaught page errors.
 */
export const test = base.extend<{ guard: Guard; hydrationBarrier: boolean }>({
  // Navigations wait for React to hydrate (e2e/hydration.ts). Specs that
  // check what a visitor gets when acting immediately turn this off.
  hydrationBarrier: [true, { option: true }],
  page: async ({ page, hydrationBarrier }, provide) => {
    await installHydrationProbe(page);
    if (hydrationBarrier) addHydrationBarrier(page);
    await provide(page);
  },
  guard: [
    async ({ page, baseURL }, use) => {
      const origin = new URL(baseURL!).origin;
      const guard: Guard = { externalRequests: [] };
      const blockedWrites: string[] = [];
      const pageErrors: string[] = [];

      await page.route("**/*", (route) => {
        const url = new URL(route.request().url());

        if (url.origin !== origin) {
          guard.externalRequests.push(url.href);
          return route.abort("blockedbyclient");
        }

        if (writeRoutes.includes(url.pathname) && route.request().method() !== "GET") {
          blockedWrites.push(`${route.request().method()} ${url.pathname}`);
          return route.abort("blockedbyclient");
        }

        return route.continue();
      });
      page.on("pageerror", (error) => pageErrors.push(error.message));

      await use(guard);

      expect(blockedWrites, "form submissions attempted").toEqual([]);
      expect(pageErrors, "uncaught page errors").toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
