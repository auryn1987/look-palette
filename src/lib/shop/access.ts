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
 * - Off Vercel (local builds, CI): only with the explicit opt-in
 *   `LOOK_PALETTE_SHOP_PREVIEW=1`, set by `npm run build:e2e`, the Playwright
 *   server and the CI smoke step. It is ignored on Vercel, so it can never
 *   switch the shop on in a deployment.
 *
 * `/shop` itself is prerendered, so the decision is made at build time for it
 * and at request time for the dynamic routes; both see the same variables.
 * Shop pages are also noindex and excluded from the sitemap.
 */
export function isShopPreviewEnabled(env: Env = process.env) {
  const onVercel = Boolean(env.VERCEL) || Boolean(env.VERCEL_ENV);
  if (onVercel) {
    return env.VERCEL === "1" && env.VERCEL_ENV === "preview";
  }
  return env.LOOK_PALETTE_SHOP_PREVIEW === "1";
}
