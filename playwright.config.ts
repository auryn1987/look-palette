import { defineConfig, devices } from "@playwright/test";

// Browser tests run against a production build (`npm run build` first).
// Set E2E_BASE_URL to test an already-running server instead, for example a
// Vercel preview.
const externalBaseUrl = process.env.E2E_BASE_URL;
const port = 3100;

export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : "list",
  timeout: 30_000,
  use: {
    baseURL: externalBaseUrl ?? `http://localhost:${port}`,
    trace: "retain-on-failure",
    extraHTTPHeaders: process.env.VERCEL_AUTOMATION_BYPASS_SECRET
      ? { "x-vercel-protection-bypass": process.env.VERCEL_AUTOMATION_BYPASS_SECRET }
      : undefined,
  },
  // One engine keeps CI fast. Mobile layouts are covered by setting a phone
  // viewport in the tests that need it. E2E_ALL_BROWSERS=1 adds Firefox and
  // WebKit (Safari's engine), e.g. for a staging check.
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"] } },
    ...(process.env.E2E_ALL_BROWSERS
      ? [
          {
            name: "firefox",
            use: {
              ...devices["Desktop Firefox"],
              // Firefox rejects grantPermissions("clipboard-read"). Enable
              // native clipboard access only in the isolated test profile.
              launchOptions: { firefoxUserPrefs: { "dom.events.testing.asyncClipboard": true } },
            },
          },
          { name: "webkit", use: { ...devices["Desktop Safari"] } },
        ]
      : []),
  ],
  webServer: externalBaseUrl
    ? undefined
    : {
        command: `npm run start -- --port ${port}`,
        url: `http://localhost:${port}`,
        reuseExistingServer: !process.env.CI,
        timeout: 60_000,
        // Values set here, even empty ones, win over .env.local. The server
        // under test therefore has no Convex backend and no Vercel
        // environment, so it cannot write to any database and must not load
        // analytics.
        env: {
          CONVEX_DEPLOYMENT: "",
          CONVEX_URL: "",
          NEXT_PUBLIC_CONVEX_URL: "",
          CONVEX_PROD_URL: "",
          CONVEX_PREVIEW_URL: "",
          VERCEL: "",
          VERCEL_ENV: "",
          // Serves the preview-only synthetic shop (src/lib/shop/access.ts).
          LOOK_PALETTE_SHOP_PREVIEW: "1",
          // Same as `build:e2e`, for pages rendered per request.
          LOOK_PALETTE_E2E_MOCK_ANALYTICS: "1",
        },
      },
});
