#!/usr/bin/env node
// Smoke-tests a running Look Palette deployment.
//
// Usage: node scripts/smoke.mjs [baseUrl]
//
// Environment options:
//   SMOKE_EXPECT_NO_BACKEND=true     Require POST /api/subscribe to return 503,
//                                    proving an unconfigured server fails closed.
//   VERCEL_AUTOMATION_BYPASS_SECRET  Sent as x-vercel-protection-bypass for
//                                    protected preview deployments.
//   SMOKE_EXPECT_SHOP_PREVIEW=true   Expect the preview-only shop (/shop) to be
//                                    served, noindexed. Use for previews and
//                                    local builds. By default the shop must
//                                    404, as it does in production.
//   SMOKE_EXPECT_NEWSLETTER_PREVIEW=true
//                                    Expect the unlaunched newsletter (/newsletter
//                                    and the palette-guide signup) to be served,
//                                    noindexed. Use for previews and local
//                                    builds. By default /newsletter must 404 and
//                                    no guide may contain the signup, as in
//                                    production until launch.
//   SMOKE_EXPECT_NOINDEX=true        Expect every page to send X-Robots-Tag
//                                    noindex (Cloudflare staging on workers.dev).
//                                    On https://lookpalette.com the homepage
//                                    must never send it.
//   SMOKE_EXPECT_SECURITY_HEADERS=true
//                                    Expect the Cloudflare security headers
//                                    (worker/security-headers.mjs) on pages, API
//                                    answers, 404s and static files, plus the
//                                    report-only CSP where noindex is expected
//                                    (staging) and no CSP at all elsewhere. Set
//                                    for Cloudflare targets only: Vercel and
//                                    `next start` don't send them.
//   SMOKE_EXPECT_NO_NEL=true         Expect no Network Error Logging headers
//                                    (`nel`, `report-to`). For lookpalette.com
//                                    once NEL is off for the zone (T14.6 C7).
//   SMOKE_EXPECT_CONSENT_UI=true     Expect the consent banner and the footer's
//                                    "Privacy choices" control (staging, which
//                                    is inert, and the browser-test build). By
//                                    default they must be absent, as they are
//                                    in production while analytics are
//                                    suspended (getConsentMode: "off").
//
// Cloudflare Web Analytics loads only in the browser, after consent, and GA4,
// Clarity and the Meta Pixel are retired, so
// their markers must never be in any page's server HTML, whether analytics
// are suspended or not. Check that it loads after consent in a browser.
//
// Only GET requests are sent unless SMOKE_EXPECT_NO_BACKEND is set, so it is
// safe to run against production.

import { SECURITY_HEADERS } from "../worker/security-headers.mjs";

const baseUrl = (process.argv[2] ?? "http://localhost:3000").replace(/\/+$/, "");
const expectNoBackend = process.env.SMOKE_EXPECT_NO_BACKEND === "true";
const bypassSecret = process.env.VERCEL_AUTOMATION_BYPASS_SECRET;
const expectShopPreview = process.env.SMOKE_EXPECT_SHOP_PREVIEW === "true";
const expectNewsletterPreview = process.env.SMOKE_EXPECT_NEWSLETTER_PREVIEW === "true";
const expectNoindex = process.env.SMOKE_EXPECT_NOINDEX === "true";
const expectConsentUi = process.env.SMOKE_EXPECT_CONSENT_UI === "true";
const expectSecurityHeaders = process.env.SMOKE_EXPECT_SECURITY_HEADERS === "true";
const expectNoNel = process.env.SMOKE_EXPECT_NO_NEL === "true";
const isLiveSite = new URL(baseUrl).host === "lookpalette.com";
const shopRoutes = ["/shop", "/shop/warm-autumn", "/shop/warm-autumn/product/fx-wool-coat"];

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
  "/robots.txt",
  "/blog",
];

// Any of these in a page's HTML means analytics are wired into it.
const analyticsMarkers = [
  "googletagmanager.com/gtag/js",
  "clarity.ms/tag",
  "connect.facebook.net/en_US/fbevents.js",
  "G-VH7XSDP7VY",
  "yb7mjs8mzh",
  "930663906200948",
  // Cloudflare zone features that inject scripts into proxied HTML: Web
  // Analytics, Zaraz, Rocket Loader, Email Address Obfuscation and bot
  // challenges. They must stay off on the lookpalette.com zone.
  "cloudflareinsights.com",
  "/cdn-cgi/",
];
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

// Shop Your Palette is a preview-only prototype with synthetic data.
for (const route of shopRoutes) {
  if (expectShopPreview) {
    await check(`GET ${route} -> 200, noindex`, async () => {
      const response = await request(route);
      expectStatus(response, 200);
      if (response.headers.get("x-robots-tag") !== "noindex, nofollow") {
        throw new Error(`X-Robots-Tag was ${response.headers.get("x-robots-tag")}`);
      }
      // Next.js closes the tag with "/>"; vinext's streamed pages with ">".
      if (!/<meta name="robots" content="noindex, nofollow"\s*\/?>/.test(await response.text())) {
        throw new Error("robots meta tag missing");
      }
    });
  } else {
    await check(`GET ${route} -> 404 (shop not released)`, async () => {
      expectStatus(await request(route), 404);
    });
  }
}

// Entry points (header "Shop", guide panel, result links) exist only where
// the shop does (src/components/shop/shop-links.tsx).
await check(
  expectShopPreview ? "pages link to the shop (preview)" : "no page links to the shop (not released)",
  async () => {
    for (const route of ["/", "/palettes/soft-autumn"]) {
      const present = /href="\/shop[/"?]/.test(await (await request(route)).text());
      if (present !== expectShopPreview) throw new Error(`${route}: shop link ${present ? "present" : "absent"}`);
    }
  },
);

// The newsletter is not launched (src/lib/newsletter/access.ts).
for (const route of ["/newsletter", "/newsletter/confirmed", "/newsletter/preferences"]) {
  if (expectNewsletterPreview) {
    await check(`GET ${route} -> 200, noindex`, async () => {
      const response = await request(route);
      expectStatus(response, 200);
      if (!/<meta name="robots" content="noindex, nofollow"\s*\/?>/.test(await response.text())) {
        throw new Error("robots meta tag missing");
      }
    });
  } else {
    await check(`GET ${route} -> 404 (newsletter not launched)`, async () => {
      expectStatus(await request(route), 404);
    });
  }
}

await check(
  expectNewsletterPreview
    ? "palette guide offers the newsletter (preview)"
    : "palette guide has no newsletter signup (not launched)",
  async () => {
    const html = await (await request("/palettes/soft-autumn")).text();
    const present = html.includes('data-testid="palette-newsletter"');
    if (present !== expectNewsletterPreview) {
      throw new Error(`newsletter signup ${present ? "present" : "absent"}`);
    }
  },
);

await check("sitemap does not list the newsletter", async () => {
  if ((await (await request("/sitemap.xml")).text()).includes("/newsletter")) {
    throw new Error("/newsletter found in sitemap.xml");
  }
});

await check("sitemap does not list the shop", async () => {
  if ((await (await request("/sitemap.xml")).text()).includes("/shop")) {
    throw new Error("/shop found in sitemap.xml");
  }
});

// The app's own robots.txt must reach visitors, not a Cloudflare fallback.
await check("robots.txt names the sitemap and disallows the shop", async () => {
  const text = await (await request("/robots.txt")).text();
  if (!text.includes("Sitemap: https://lookpalette.com/sitemap.xml")) {
    throw new Error("no Sitemap line in robots.txt");
  }
  if (!/^Disallow: \/shop$/m.test(text)) {
    throw new Error("robots.txt does not disallow /shop");
  }
});

// Drafts carry a noindex meta tag. Every article the sitemap lists must be
// live and indexable, so a draft can never be in it.
await check("sitemap articles are live and indexable", async () => {
  const sitemap = await (await request("/sitemap.xml")).text();
  const paths = [...sitemap.matchAll(/<loc>https:\/\/[^<]+?(\/blog\/[a-z0-9-]+)<\/loc>/g)].map((match) => match[1]);
  for (const path of paths) {
    const response = await request(path);
    const html = await response.text();
    if (response.status !== 200 || /<meta name="robots" content="[^"]*noindex/.test(html)) {
      throw new Error(`${path} is in sitemap.xml but is ${response.status === 200 ? "noindex" : response.status}`);
    }
  }
});

// Cloudflare injects the Web Analytics (RUM) beacon only into responses to
// requests that accept HTML, so ask the way a browser does.
function requestPage(path) {
  return request(path, { headers: { accept: "text/html,application/xhtml+xml" } });
}

await check("analytics absent from the server HTML of /", async () => {
  const html = await (await requestPage("/")).text();

  for (const marker of analyticsMarkers) {
    if (html.includes(marker)) {
      throw new Error(`${marker} was found in the page`);
    }
  }
});

// The layout renders ConsentManager and the footer's "Privacy choices" button
// only when the consent mode is not "off". Production stays "off" while
// analytics are suspended (src/lib/app-environment.ts).
const consentUiMarkers = [">Privacy choices</button>", "ConsentManager"];

await check(
  expectConsentUi ? "consent UI present on / (inert or mock)" : "consent UI absent on / (analytics suspended)",
  async () => {
    const html = await (await request("/")).text();
    const found = consentUiMarkers.filter((marker) => html.includes(marker));

    if (expectConsentUi && found.length !== consentUiMarkers.length) {
      throw new Error("the consent UI is missing");
    }
    if (!expectConsentUi && found.length > 0) {
      throw new Error(`consent UI found: ${found.join(", ")}`);
    }
  },
);

// The self-assessment must never load analytics, even in production.
await check("analytics scripts absent on the self-assessment", async () => {
  const html = await (await requestPage("/tools/seasonal-color-analysis/quiz")).text();

  for (const marker of analyticsMarkers) {
    if (html.includes(marker)) {
      throw new Error(`${marker} was found in the quiz page`);
    }
  }
});

// Headers Vercel sends and the Cloudflare Worker reproduces (worker/).
const headerRoutes = ["/", "/palettes/warm-autumn", "/tools/seasonal-color-analysis/quiz", "/sitemap.xml"];

// The site sets no cookies from the server; consent is stored client-side.
// On Cloudflare, Bot Fight Mode and similar zone features would add __cf_bm.
await check("pages set no cookies", async () => {
  for (const route of headerRoutes) {
    const cookie = (await request(route)).headers.get("set-cookie");
    if (cookie) {
      throw new Error(`${route}: Set-Cookie ${cookie.split("=")[0]}`);
    }
  }
});

// Deployments only: `next start` itself sends `s-maxage=31536000` for
// prerendered pages, which Vercel's edge replaces; tests/cloudflare-worker.test.ts
// covers the Worker's own header policy.
if (baseUrl.startsWith("https://")) {
  await check("HSTS on HTTPS pages", async () => {
    for (const route of headerRoutes) {
      const value = (await request(route)).headers.get("strict-transport-security");
      if (!value?.includes("max-age=63072000")) {
        throw new Error(`${route}: Strict-Transport-Security was ${value}`);
      }
    }
  });

  await check("pages are not cached by shared caches", async () => {
    for (const route of headerRoutes) {
      const value = (await request(route)).headers.get("cache-control") ?? "";
      if (/s-maxage|immutable/i.test(value) || /max-age=[1-9]/.test(value)) {
        throw new Error(`${route}: Cache-Control was ${value}`);
      }
    }
  });
}

if (expectNoindex) {
  await check("every page is noindex (staging)", async () => {
    for (const route of [...headerRoutes, "/about"]) {
      const value = (await request(route)).headers.get("x-robots-tag");
      if (value !== "noindex, nofollow") {
        throw new Error(`${route}: X-Robots-Tag was ${value}`);
      }
    }
  });
} else if (isLiveSite) {
  await check("the live homepage is indexable", async () => {
    const value = (await request("/")).headers.get("x-robots-tag");
    if (value?.includes("noindex")) {
      throw new Error(`X-Robots-Tag was ${value}`);
    }
  });
}

// vinext keeps prerendered pages in the Worker's assets. They must only be
// reachable through the Worker, never as raw files.
await check("prerender cache files are not served directly", async () => {
  expectStatus(await request("/_vinext/static-cache/index.html"), 404);
});

// Pages and API answers get these from the Worker, static files from the
// assets' _headers file (T14.6).
const headerTargets = [
  ["page", "/"],
  ["API answer", "/api/subscribe"],
  ["404", "/smoke-test-route-that-does-not-exist"],
  ["static file", "/favicon.svg"],
];

if (expectSecurityHeaders) {
  for (const [label, route] of headerTargets) {
    await check(`security headers: ${label} (${route})`, async () => {
      const response = await request(route);
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
        if (response.headers.get(name) !== value) {
          throw new Error(`${name} was ${response.headers.get(name)}`);
        }
      }
      if (response.headers.get("content-security-policy")) {
        throw new Error("an enforced Content-Security-Policy is sent");
      }
      // Report-only CSP: Worker responses on staging only.
      const reportOnly = Boolean(response.headers.get("content-security-policy-report-only"));
      const wanted = expectNoindex && label !== "static file";
      if (reportOnly !== wanted) {
        throw new Error(`report-only CSP ${reportOnly ? "present" : "missing"}`);
      }
    });
  }
}

if (expectNoNel) {
  for (const [label, route] of headerTargets) {
    await check(`no Network Error Logging: ${label} (${route})`, async () => {
      const response = await request(route);
      for (const name of ["nel", "report-to"]) {
        if (response.headers.has(name)) throw new Error(`${name} header present`);
      }
    });
  }
}

if (expectNoBackend) {
  await check("POST /api/subscribe without Convex config -> 503", async () => {
    const response = await request("/api/subscribe", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email: "smoke-test@example.com", source: "smoke" }),
    });
    expectStatus(response, 503);
  });

  // Previews fail closed without a backend; production-target builds 404
  // before reading the body.
  await check(
    `POST /api/newsletter/subscribe without backend -> ${expectNewsletterPreview ? 503 : 404}`,
    async () => {
      const response = await request("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          email: "smoke-test@example.com",
          season: "unknown",
          source: "newsletter-page",
          consent: true,
          consentTextVersion: "2026-12-09.1",
        }),
      });
      expectStatus(response, expectNewsletterPreview ? 503 : 404);
    },
  );
}

if (failures.length > 0) {
  console.error(`\n${failures.length} smoke check(s) failed.`);
  process.exit(1);
}

console.log("\nAll smoke checks passed.");
