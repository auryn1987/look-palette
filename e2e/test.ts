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
  "cloudflareinsights.com",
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
 * WebKit's report of a same-origin RSC prefetch it cancelled on navigation.
 * Links that already carry a query (`/shop/x?category=tops`) get `&_rsc=`.
 */
export const webkitCancelledPrefetch =
  /^Fetch API cannot load (https?:\/\/[^\s?]+)\?(?:[^\s?#]*&)?_rsc=[\w-]+ due to access control checks\.$/;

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
    async ({ page, baseURL, browserName }, use, testInfo) => {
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
      // WebKit reports each Next.js link prefetch (`?_rsc=`) it cancels
      // because the page is navigating away as "Fetch API cannot load …
      // due to access control checks". The page's own error handlers never
      // see it and nothing is shown to visitors (investigated in T14 Phase 4,
      // docs/TESTING.md). Only that exact report, on WebKit, within a second
      // of the page starting a new navigation, is set aside; it is recorded
      // as an annotation, never silently dropped. Every other error fails.
      let navigationStartedAt = -Infinity;
      page.on("request", (request) => {
        if (request.isNavigationRequest() && request.frame() === page.mainFrame()) navigationStartedAt = Date.now();
      });
      page.on("pageerror", (error) => {
        // WebKit's error is split at "http:" into name and message, so the
        // full text is the first line of the stack.
        const cancelled = webkitCancelledPrefetch.exec((error.stack ?? error.message).split("\n")[0]);
        if (
          browserName === "webkit" &&
          cancelled &&
          new URL(cancelled[1]).origin === origin &&
          Date.now() - navigationStartedAt < 1000
        ) {
          testInfo.annotations.push({ type: "webkit-cancelled-prefetch", description: error.message });
          return;
        }
        pageErrors.push(error.message);
      });

      await use(guard);

      expect(blockedWrites, "form submissions attempted").toEqual([]);
      expect(pageErrors, "uncaught page errors").toEqual([]);
    },
    { auto: true },
  ],
});

/**
 * The key that moves keyboard focus to the next control. Safari's Tab only
 * reaches form fields unless "Press Tab to highlight each item" is on;
 * Option+Tab reaches buttons and links too, as Safari keyboard users press
 * it. Playwright's WebKit follows that default (docs/TESTING.md).
 */
export const tabKey = (browserName: string) => (browserName === "webkit" ? "Alt+Tab" : "Tab");

export { expect };
