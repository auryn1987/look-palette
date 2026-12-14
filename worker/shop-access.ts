/**
 * Access control for the shop on the staging Worker (T15.4 step F). Kept free
 * of Workers APIs so it can be unit-tested (`tests/shop-access.test.ts`).
 *
 * Staging is public on workers.dev, so when the shop is built in there,
 * `/shop` answers 404 unless the visitor holds the access cookie. The cookie
 * is set by `/_shop-access?key=<SHOP_ACCESS_TOKEN>` (a Worker secret of at
 * least 32 characters) and holds a hash of the token, not the token. Without
 * the secret, `/shop` is always 404. Production never serves the shop.
 *
 * `SHOP_ACCESS_GATE=off` (a build-time variable, cloudflare.config.ts) opens
 * the synthetic preview shop for CI's local Worker tests. It never opens a
 * live-mode shop, and the staging workflow always builds with the gate on.
 */

export const SHOP_ACCESS_PATH = "/_shop-access";
export const SHOP_ACCESS_COOKIE = "lp_shop_access";
const MAX_AGE_SECONDS = 8 * 60 * 60;

async function cookieValue(token: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`lp-shop-access:${token}`));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function equal(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0);
  return diff === 0;
}

function notFound() {
  return new Response("Not found", { status: 404, headers: { "content-type": "text/plain; charset=utf-8", "cache-control": "no-store" } });
}

const isShopPath = (pathname: string) => pathname === "/shop" || pathname.startsWith("/shop/");

/** A response that ends the request (404 or the cookie redirect), or null to continue. */
export async function shopAccess(request: Request, env: Record<string, unknown>): Promise<Response | null> {
  const url = new URL(request.url);
  if (url.pathname !== SHOP_ACCESS_PATH && !isShopPath(url.pathname)) return null;
  // Production: shop pages 404 on their own; the access path doesn't exist.
  if (env.LOOK_PALETTE_ENV === "production") return url.pathname === SHOP_ACCESS_PATH ? notFound() : null;

  if (env.SHOP_ACCESS_GATE === "off" && env.LOOK_PALETTE_ENV === "preview" && !env.SHOP_LIVE_PROVIDER && url.pathname !== SHOP_ACCESS_PATH) {
    return null;
  }

  const token = typeof env.SHOP_ACCESS_TOKEN === "string" ? env.SHOP_ACCESS_TOKEN : "";
  if (token.length < 32) return notFound();
  const expected = await cookieValue(token);

  if (url.pathname === SHOP_ACCESS_PATH) {
    if (request.method !== "GET" || !equal(url.searchParams.get("key") ?? "", token)) return notFound();
    const secure = url.protocol === "https:" ? "; Secure" : "";
    return new Response(null, {
      status: 303,
      headers: {
        location: "/shop",
        "cache-control": "no-store",
        "set-cookie": `${SHOP_ACCESS_COOKIE}=${expected}; Path=/shop; Max-Age=${MAX_AGE_SECONDS}; HttpOnly; SameSite=Lax${secure}`,
      },
    });
  }

  const cookie = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((part) => part.trim().split("="))
    .find(([name]) => name === SHOP_ACCESS_COOKIE)?.[1];
  return cookie && equal(cookie, expected) ? null : notFound();
}
