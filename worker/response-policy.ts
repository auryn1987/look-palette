/**
 * Response headers the Cloudflare Worker adds or rewrites. Kept free of
 * Workers APIs so it can be unit-tested (`tests/cloudflare-worker.test.ts`).
 */
import { SECURITY_HEADERS, STAGING_CSP_REPORT_ONLY } from "./security-headers.mjs";

/** Vercel's default HSTS header on lookpalette.com, kept identical. */
export const HSTS = "max-age=63072000";

/** What Vercel sends for every page, prerendered or not. */
export const PAGE_CACHE_CONTROL = "public, max-age=0, must-revalidate";

export function applyResponsePolicy(
  request: Request,
  response: Response,
  lookPaletteEnv: unknown,
): Response {
  const headers = new Headers(response.headers);
  const url = new URL(request.url);

  // vinext serves prerendered pages with `s-maxage=31536000`. Vercel revalidates
  // every page, and a year-long shared cache could keep HTML that points at
  // assets a later deployment removed.
  const cacheControl = headers.get("cache-control");
  if (cacheControl && /s-maxage/i.test(cacheControl)) {
    headers.set("cache-control", PAGE_CACHE_CONTROL);
  }

  if (url.protocol === "https:" && !headers.has("strict-transport-security")) {
    headers.set("strict-transport-security", HSTS);
  }

  for (const [name, value] of Object.entries(SECURITY_HEADERS)) {
    headers.set(name, value);
  }

  // Only production may be indexed. Staging on workers.dev is public, and
  // anything without an explicit production setting fails closed.
  if (lookPaletteEnv !== "production") {
    headers.set("x-robots-tag", "noindex, nofollow");
    headers.set("content-security-policy-report-only", STAGING_CSP_REPORT_ONLY);
  }

  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}
