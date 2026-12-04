import { getAppEnvironment } from "@/lib/app-environment";

type Env = Record<string, string | undefined>;

/**
 * Shop Your Palette is a preview-only prototype with synthetic data. Every
 * shop route calls `notFound()` in production, so nothing under /shop is
 * served on lookpalette.com until a launch is approved. Anything that is not
 * positively production (local, CI, Vercel previews) shows the prototype.
 * Shop pages are also noindex and excluded from the sitemap.
 */
export function isShopPreviewEnabled(env: Env = process.env) {
  return getAppEnvironment(env) !== "production";
}
