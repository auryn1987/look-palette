import { describe, expect, it, vi } from "vitest";
import { SHOP_ACCESS_COOKIE, SHOP_ACCESS_PATH, shopAccess } from "../worker/shop-access";
import { getShopSources, shopMode } from "@/lib/shop/sources";

/*
 * T15.4 step F: access-controlled live staging. The Worker gate and the
 * conditions under which the shop uses the live provider.
 */

const TOKEN = "t".repeat(40);
const staging = { LOOK_PALETTE_ENV: "preview", SHOP_ACCESS_TOKEN: TOKEN };
const get = (path: string, cookie?: string) => new Request(`https://staging.example.workers.dev${path}`, cookie ? { headers: { cookie } } : {});

async function cookieFor(env: Record<string, unknown>) {
  const res = await shopAccess(get(`${SHOP_ACCESS_PATH}?key=${TOKEN}`), env);
  return res!.headers.get("set-cookie")!.split(";")[0];
}

describe("staging shop access gate (worker/shop-access.ts)", () => {
  it("leaves every other path alone", async () => {
    for (const path of ["/", "/quiz", "/shopping", "/api/subscribe", "/_next/static/x.js"]) expect(await shopAccess(get(path), staging)).toBeNull();
  });

  it("answers 404 for the shop without the cookie, and always without a token configured", async () => {
    for (const path of ["/shop", "/shop/warm-autumn", "/shop/warm-autumn/product/x?_rsc=1"]) {
      expect((await shopAccess(get(path), staging))?.status).toBe(404);
      expect((await shopAccess(get(path, `${SHOP_ACCESS_COOKIE}=guess`), staging))?.status).toBe(404);
    }
    for (const env of [{ LOOK_PALETTE_ENV: "preview" }, { LOOK_PALETTE_ENV: "preview", SHOP_ACCESS_TOKEN: "short" }]) {
      expect((await shopAccess(get("/shop"), env))?.status).toBe(404);
      expect((await shopAccess(get(`${SHOP_ACCESS_PATH}?key=short`), env))?.status).toBe(404);
    }
  });

  it("sets a hashed, HttpOnly, shop-scoped cookie for the right key only", async () => {
    expect((await shopAccess(get(`${SHOP_ACCESS_PATH}?key=wrong`), staging))?.status).toBe(404);
    expect((await shopAccess(new Request(`https://x.workers.dev${SHOP_ACCESS_PATH}?key=${TOKEN}`, { method: "POST" }), staging))?.status).toBe(404);
    const res = (await shopAccess(get(`${SHOP_ACCESS_PATH}?key=${TOKEN}`), staging))!;
    expect(res.status).toBe(303);
    expect(res.headers.get("location")).toBe("/shop");
    const cookie = res.headers.get("set-cookie")!;
    expect(cookie).toMatch(/^lp_shop_access=[0-9a-f]{64}; Path=\/shop; Max-Age=28800; HttpOnly; SameSite=Lax; Secure$/);
    expect(cookie).not.toContain(TOKEN);
    expect(await shopAccess(get("/shop/warm-autumn", await cookieFor(staging)), staging)).toBeNull();
  });

  it("invalidates cookies when the token changes", async () => {
    const old = await cookieFor(staging);
    expect((await shopAccess(get("/shop", old), { ...staging, SHOP_ACCESS_TOKEN: "u".repeat(40) }))?.status).toBe(404);
  });

  it("opens only the synthetic preview shop when built with the gate off (CI's local Worker)", async () => {
    const ci = { LOOK_PALETTE_ENV: "preview", SHOP_ACCESS_GATE: "off" };
    expect(await shopAccess(get("/shop/warm-autumn"), ci)).toBeNull();
    // Never a live shop, never the cookie path, never production.
    expect((await shopAccess(get("/shop"), { ...ci, SHOP_LIVE_PROVIDER: "channel3" }))?.status).toBe(404);
    expect((await shopAccess(get(`${SHOP_ACCESS_PATH}?key=x`), ci))?.status).toBe(404);
    expect(await shopAccess(get("/shop"), { ...ci, LOOK_PALETTE_ENV: "production" })).toBeNull();
  });

  it("is always on in the deployed staging build", async () => {
    const { readFileSync } = await import("node:fs");
    const workflow = readFileSync(new URL("../.github/workflows/cloudflare-staging.yml", import.meta.url), "utf8");
    expect(workflow).toMatch(/LOOK_PALETTE_SHOP_GATE: "on"/);
    expect(workflow).not.toMatch(/LOOK_PALETTE_SHOP_GATE: "off"/);
  });

  it("does nothing in production, where the shop pages 404 themselves", async () => {
    expect(await shopAccess(get("/shop"), { LOOK_PALETTE_ENV: "production", SHOP_ACCESS_TOKEN: TOKEN })).toBeNull();
    expect((await shopAccess(get(`${SHOP_ACCESS_PATH}?key=${TOKEN}`), { LOOK_PALETTE_ENV: "production", SHOP_ACCESS_TOKEN: TOKEN }))?.status).toBe(404);
  });
});

describe("live shop mode (src/lib/shop/sources.ts)", () => {
  const live = {
    LOOK_PALETTE_ENV: "preview",
    LOOK_PALETTE_SHOP_PREVIEW: "1",
    SHOP_LIVE_PROVIDER: "channel3",
    CHANNEL3_API_KEY: "k".repeat(32),
    CONVEX_SERVER_SECRET: "s".repeat(40),
    CONVEX_PREVIEW_URL: "https://dev-example.convex.cloud",
    SHOP_LIVE_CATALOGUE: JSON.stringify({ version: 1, colourways: [], decisions: [], merchants: [] }),
  };

  it("uses fixtures unless the live provider is asked for", () => {
    expect(shopMode({ ...live, SHOP_LIVE_PROVIDER: undefined })).toBe("fixtures");
    expect(shopMode({ ...live, SHOP_LIVE_PROVIDER: "Channel3" })).toBe("fixtures");
  });

  it("goes live only on a Cloudflare preview build with every requirement", () => {
    expect(shopMode(live)).toBe("live");
    for (const change of [
      { LOOK_PALETTE_ENV: "production" }, { LOOK_PALETTE_SHOP_PREVIEW: undefined }, { CHANNEL3_API_KEY: "" },
      { CONVEX_SERVER_SECRET: "short" }, { SHOP_LIVE_CATALOGUE: undefined }, { VERCEL: "1", VERCEL_ENV: "preview" },
    ]) {
      expect(shopMode({ ...live, ...change }), JSON.stringify(change)).toBe("live-misconfigured");
    }
  });

  it("shows no products, never samples, when the live set is invalid or holds non-provider records", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const SHOP_LIVE_CATALOGUE of [
      "not json",
      JSON.stringify({ version: 2, colourways: [], decisions: [], merchants: [] }),
      JSON.stringify({ version: 1, colourways: [{ provider: "fixtures", productId: "p", variantId: "v", category: "tops", status: "active", addedBy: "x", addedAt: "2026-12-14T00:00:00Z" }], decisions: [], merchants: [] }),
      JSON.stringify({ version: 1, colourways: [{ provider: "channel3", productId: "p", variantId: "v", category: "tops", status: "active", addedBy: "x", addedAt: "2026-12-14T00:00:00Z", title: "Coat" }], decisions: [], merchants: [] }),
    ]) {
      const sources = getShopSources({}, { ...live, SHOP_LIVE_CATALOGUE });
      expect(sources.mode).toBe("live-misconfigured");
      expect(await sources.catalogue.listColourways()).toEqual([]);
      expect(sources.provider.synthetic).toBe(true);
      expect(await sources.provider.getProduct("fx-wool-coat")).toBeNull();
    }
    expect(error).toHaveBeenCalled();
  });

  it("loads a valid live set into read-only memory stores with its merchant list", async () => {
    const colourway = { provider: "channel3", productId: "p1", variantId: "p1", category: "tops", status: "active", addedBy: "owner", addedAt: "2026-12-14T00:00:00.000Z" };
    const sources = getShopSources({}, { ...live, SHOP_LIVE_CATALOGUE: JSON.stringify({ version: 1, colourways: [colourway], decisions: [], merchants: ["shop.example"] }) });
    expect(sources.mode).toBe("live");
    expect(sources.provider.id).toBe("channel3");
    expect(sources.approvedMerchants).toEqual(["shop.example"]);
    expect(await sources.catalogue.listColourways()).toEqual([colourway]);
    await expect(sources.catalogue.saveColourway(colourway as never)).rejects.toThrow(/read-only/);
  });
});

describe("shop notice", () => {
  it("says private test with live data in live mode, sample data otherwise", async () => {
    const { renderToStaticMarkup } = await import("react-dom/server");
    const { createElement } = await import("react");
    const { ShopPreviewNotice } = await import("@/components/shop/preview-notice");
    expect(renderToStaticMarkup(createElement(ShopPreviewNotice))).toContain("made-up sample");
    const live = renderToStaticMarkup(createElement(ShopPreviewNotice, { live: true }));
    expect(live).toContain("Private test");
    expect(live).not.toContain("sample");
  });
});
