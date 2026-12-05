import { getHostingPlatform } from "@/lib/app-environment";

type Env = Record<string, string | undefined>;

/**
 * Shop Your Palette is a preview-only prototype with synthetic data. Every
 * shop layout and page calls `notFound()` unless this returns true, so
 * nothing under /shop is served on lookpalette.com until a launch is approved.
 *
 * Allow-list, failing closed:
 * - On Vercel (any Vercel variable present): only `VERCEL=1` with
 *   `VERCEL_ENV=preview`. Production, development, unknown, missing or
 *   malformed values are all off.
 * - On Cloudflare (`LOOK_PALETTE_ENV` set, or the Workers runtime): only
 *   `LOOK_PALETTE_ENV=preview` together with `LOOK_PALETTE_SHOP_PREVIEW=1`.
 *   Production, `local`, unknown or missing values are all off, with or
 *   without the flag.
 * - Locally (local builds, CI): only with the explicit opt-in
 *   `LOOK_PALETTE_SHOP_PREVIEW=1`, set by `npm run build:e2e`, the Playwright
 *   server and the CI smoke step. It is ignored on Vercel, so it can never
 *   switch the shop on in a Vercel deployment.
 *
 * `/shop` itself is prerendered, so the decision is made at build time for it
 * and at request time for the dynamic routes; both see the same variables.
 * Shop pages are also noindex and excluded from the sitemap.
 */
export function isShopPreviewEnabled(env: Env = process.env) {
  switch (getHostingPlatform(env)) {
    case "vercel":
      return env.VERCEL === "1" && env.VERCEL_ENV === "preview" && !env.LOOK_PALETTE_ENV;
    case "cloudflare":
      return env.LOOK_PALETTE_ENV === "preview" && env.LOOK_PALETTE_SHOP_PREVIEW === "1";
    case "local":
      return env.LOOK_PALETTE_SHOP_PREVIEW === "1";
  }
}
