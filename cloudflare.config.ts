import { bindings, defineConfig, defineWorker } from "cf/config";

// The target is chosen by LOOK_PALETTE_ENV at build time, and
// scripts/cloudflare-build.mjs refuses to build without a valid one. Pages are
// prerendered on the build machine, so the build and the Worker must agree;
// this file declares the same values as Worker variables. See docs/CLOUDFLARE.md.
const target = process.env.LOOK_PALETTE_ENV;

/** Everything in public/. tests/cloudflare-environment.test.ts keeps it in sync. */
export const PUBLIC_ASSET_PATHS = [
  "/blog/*",
  "/eyes/*",
  "/fonts/*",
  "/gemstones/*",
  "/hair/*",
  "/hero/*",
  "/images/*",
  "/metal/*",
  "/models/*",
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
    // Production only: about 4× the slowest request measured on staging
    // (72 ms), so a runaway request fails with error 1102 instead of running
    // for the 30 s default. Rejected on Workers Free (error 100328), so a
    // production deploy also fails until the account is on Workers Paid.
    // Staging gets the same limit once the account is upgraded.
    ...(isProduction ? { limits: { cpuMs: 300 } } : {}),
    // Request logs are off; console errors (Convex failures) are kept.
    // Traces are off (the default). See docs/CLOUDFLARE.md, Observability.
    observability: { enabled: true, logs: { invocationLogs: false } },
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
    },
  }),
});
