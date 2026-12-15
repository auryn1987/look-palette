import { bindings, defineConfig, defineWorker, triggers } from "cf/config";

// The target is chosen by LOOK_PALETTE_ENV at build time, and
// scripts/cloudflare-build.mjs refuses to build without a valid one. Pages are
// prerendered on the build machine, so the build and the Worker must agree;
// this file declares the same values as Worker variables. See docs/CLOUDFLARE.md.
const target = process.env.LOOK_PALETTE_ENV;

/** Everything in public/. tests/cloudflare-environment.test.ts keeps it in sync. */
export const PUBLIC_ASSET_PATHS = [
  "/eyes/*",
  "/fonts/*",
  "/gemstones/*",
  "/hair/*",
  "/hero/*",
  "/images/*",
  "/metal/*",
  "/models/*",
  "/og/*",
  "/social/*",
  "/favicon-32x32.png",
  "/favicon.svg",
  "/file.svg",
  "/globe.svg",
  "/google.svg",
  "/next.svg",
  "/vercel.svg",
  "/window.svg",
];

const isProduction = target === "production";
const shopPreview = !isProduction && process.env.LOOK_PALETTE_SHOP_PREVIEW === "1";
// CI's local preview Worker serves the synthetic shop to its smoke and browser
// tests without the staging access cookie (worker/shop-access.ts). The staging
// workflow always builds with the gate on; live mode ignores this switch.
const shopGateOff = shopPreview && process.env.LOOK_PALETTE_SHOP_GATE === "off";

export default defineConfig({
  worker: defineWorker({
    // Separate Workers, so a staging deploy can never replace production.
    name: isProduction ? "look-palette" : "look-palette-staging",
    entrypoint: "./worker/index.ts",
    compatibilityDate: "2026-12-05",
    // Staging is served on workers.dev. Production gets no hostname from this
    // file: lookpalette.com is attached by hand at the approved cutover
    // (docs/CLOUDFLARE-DNS-RUNBOOK.md).
    workersDev: !isProduction,
    previewUrls: false,
    // Newsletter retries and reconciliation (worker/scheduled.ts), staging
    // only. The handler does nothing without NEWSLETTER_RECONCILE_TOKEN.
    // Production gets its trigger at the newsletter launch (docs/NEWSLETTER.md §7).
    ...(isProduction ? {} : { triggers: [triggers.scheduled({ schedule: "*/15 * * * *" })] }),
    // About 4× the slowest request measured on staging (72 ms), so a runaway
    // request fails with error 1102 instead of running for the 30 s default.
    // Workers Free rejects any CPU limit (error 100328), so neither Worker
    // deploys unless the account is on Workers Paid.
    limits: { cpuMs: 300 },
    // Request logs are off; console errors (Convex failures) are kept.
    // Traces are off (the default). Query strings (UTM tags, ?from=, ?mode=)
    // are removed from request URLs in log and trace metadata (T14.6 C1).
    // See docs/CLOUDFLARE.md, Observability.
    observability: { enabled: true, redactQueryString: true, logs: { invocationLogs: false } },
    assets: {
      htmlHandling: "none",
      notFoundHandling: "none",
      // The Worker must run first for pages, so the prerendered page cache in
      // the assets is never served directly. Public files are excluded: they
      // are served as static assets, which are free and need no Worker CPU.
      runWorkerFirst: [
        "/*",
        "!/_next/static/*",
        "!/*/_next/static/*",
        ...PUBLIC_ASSET_PATHS.map((assetPath) => `!${assetPath}`),
      ],
    },
    env: {
      ASSETS: bindings.assets(),
      LOOK_PALETTE_ENV: bindings.text(isProduction ? "production" : "preview"),
      // Production reads only CONVEX_PROD_URL and staging only
      // CONVEX_PREVIEW_URL (src/lib/convex-server.ts). Each Worker declares
      // just its own, so staging has no production URL to fall back to.
      ...(isProduction
        ? { CONVEX_PROD_URL: bindings.secret() }
        : { CONVEX_PREVIEW_URL: bindings.secret() }),
      ...(shopPreview ? { LOOK_PALETTE_SHOP_PREVIEW: bindings.text("1") } : {}),
      ...(shopGateOff ? { SHOP_ACCESS_GATE: bindings.text("off") } : {}),
    },
  }),
});
