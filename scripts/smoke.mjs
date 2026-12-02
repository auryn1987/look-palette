#!/usr/bin/env node
// Smoke-tests a running Look Palette deployment.
//
// Usage: node scripts/smoke.mjs [baseUrl]
//
// Environment options:
//   SMOKE_EXPECT_ANALYTICS=true      Require GA/Clarity/Meta scripts on / (only once
//                                    they are restored behind consent; they are
//                                    suspended for now). Default: require that
//                                    they are absent. The quiz must never have them.
//   SMOKE_EXPECT_NO_BACKEND=true     Require POST /api/subscribe to return 503,
//                                    proving an unconfigured server fails closed.
//   VERCEL_AUTOMATION_BYPASS_SECRET  Sent as x-vercel-protection-bypass for
//                                    protected preview deployments.
//
// Only GET requests are sent unless SMOKE_EXPECT_NO_BACKEND is set, so it is
// safe to run against production.

const baseUrl = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");
const expectAnalytics = process.env.SMOKE_EXPECT_ANALYTICS === "true";
const expectNoBackend = process.env.SMOKE_EXPECT_NO_BACKEND === "true";
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;

const paletteSlugs = [
  "clear-spring",
  "warm-spring",
  "light-spring",
  "light-summer",
  "cool-summer",
  "soft-summer",
  "soft-autumn",
  "warm-autumn",
  "deep-autumn",
  "deep-winter",
  "cool-winter",
  "clear-winter",
];

const okRoutes = [
  "/",
  "/about",
  "/contact",
  "/faq",
  "/palettes",
  ...paletteSlugs.map((slug) => `/palettes/${slug}`),
  "/privacy-policy",
  "/terms-and-conditions",
  "/tools",
  "/tools/color-picker",
  "/tools/seasonal-color-analysis",
  "/tools/seasonal-color-analysis/quiz",
  "/dashboard",
  "/signin",
  "/signup",
  "/auth/callback",
  "/sitemap.xml",
];

// Any of these in a page's HTML means analytics are wired into it.
const analyticsMarkers = [
  "googletagmanager.com/gtag/js",
  "clarity.ms/tag",
  "connect.facebook.net/en_US/fbevents.js",
  "G-VH7XSDP7VY",
  "yb7mjs8mzh",
  "930663906200948",
];
// The analytics component is client-rendered, so only these reach the
// server HTML on pages that do load analytics.
const serverRenderedMarkers = ["googletagmanager.com/gtag/js", "930663906200948"];

const failures = [];

function request(path, init = {}) {
  const headers = new Headers(init.headers);
  if (bypassSecret) {
    headers.set("x-vercel-protection-bypass", bypassSecret);
  }

  return fetch(`${baseUrl}${path}`, { redirect: "manual", ...init, headers });
}

async function check(name, fn) {
  try {
    await fn();
    console.log(`ok    ${name}`);
  } catch (error) {
    failures.push(name);
    console.error(`FAIL  ${name}: ${error.message}`);
  }
}

function expectStatus(response, expected) {
  if (response.status !== expected) {
    throw new Error(`expected ${expected}, got ${response.status}`);
  }
}

async function waitForServer(timeoutMs = 60_000) {
  const deadline = Date.now() + timeoutMs;

  while (Date.now() < deadline) {
    try {
      await request("/");
      return;
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 1_000));
    }
  }

  throw new Error(`Server at ${baseUrl} did not respond within ${timeoutMs}ms`);
}

await waitForServer();
console.log(`Smoke testing ${baseUrl}`);

for (const route of okRoutes) {
  await check(`GET ${route} -> 200`, async () => {
    expectStatus(await request(route), 200);
  });
}

await check("GET unknown route -> 404", async () => {
  expectStatus(await request("/smoke-test-route-that-does-not-exist"), 404);
});

await check("GET /api/subscribe -> 405", async () => {
  expectStatus(await request("/api/subscribe"), 405);
});

// Photo analysis is disabled until v1.1A: the route must not exist.
for (const method of ["GET", "POST"]) {
  await check(`${method} /api/seasonal-analysis -> 404`, async () => {
    expectStatus(
      await request("/api/seasonal-analysis", {
        method,
        ...(method === "POST"
          ? {
              headers: { "content-type": "application/json" },
              body: JSON.stringify({ imageData: "" }),
            }
          : {}),
      }),
      404,
    );
  });
}

await check(
  `analytics scripts ${expectAnalytics ? "present" : "absent"} on /`,
  async () => {
    const html = await (await request("/")).text();

    for (const marker of expectAnalytics ? serverRenderedMarkers : analyticsMarkers) {
      if (html.includes(marker) !== expectAnalytics) {
        throw new Error(
          `${marker} was ${expectAnalytics ? "missing" : "found"} in the page`,
        );
      }
    }
  },
);

// The self-assessment must never load analytics, even in production.
await check("analytics scripts absent on the self-assessment", async () => {
  const html = await (await request("/tools/seasonal-color-analysis/quiz")).text();

  for (const marker of analyticsMarkers) {
    if (html.includes(marker)) {
      throw new Error(`${marker} was found in the quiz page`);
    }
  }
});

if (expectNoBackend) {
  await check("POST /api/subscribe without Convex config -> 503", async () => {
    const response = await request("/api/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "smoke-test@example.com", source: "smoke" }),
    });
    expectStatus(response, 503);
  });
}

if (failures.length > 0) {
  console.error(`\n${failures.length} smoke check(s) failed.`);
  process.exit(1);
}

console.log("\nAll smoke checks passed.");
