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
    SHOP_LIVE_CATALOGUE: JSON.stringify({ version: 2, items: [], merchants: [] }),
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

  const at = "2026-12-14T00:00:00.000Z";
  const evidence = "v1:0123456789abcdef";
  const item = (overrides: Record<number, unknown> = {}) => {
    const base: unknown[] = ["p1", "p1", "tops", "owner", at, "approved", ["warm-autumn"], true, true, evidence, null, "", false, "owner", at];
    for (const [index, value] of Object.entries(overrides)) base[Number(index)] = value;
    return base;
  };

  it("shows no products, never samples, when the live set is invalid or breaks the store rules", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    for (const SHOP_LIVE_CATALOGUE of [
      "not json",
      JSON.stringify({ version: 1, colourways: [], decisions: [], merchants: [] }),
      JSON.stringify({ version: 2, merchants: [], items: [item().slice(0, 14)] }),
      JSON.stringify({ version: 2, merchants: [], items: [item({ 6: [] })] }), // approval without seasons
      JSON.stringify({ version: 2, merchants: [], items: [item({ 9: "#a1b2c3" })] }), // not a fingerprint
      JSON.stringify({ version: 2, merchants: [], items: [item({ 2: "shoes" })] }), // unknown category
      JSON.stringify({ version: 2, merchants: [1], items: [] }),
    ]) {
      const sources = getShopSources({}, { ...live, SHOP_LIVE_CATALOGUE });
      expect(sources.mode, SHOP_LIVE_CATALOGUE).toBe("live-misconfigured");
      expect(await sources.catalogue.listColourways()).toEqual([]);
      expect(sources.provider.synthetic).toBe(true);
      expect(await sources.provider.getProduct("fx-wool-coat")).toBeNull();
    }
    expect(error).toHaveBeenCalled();
  });

  it("expands a valid compact set into read-only memory stores with its merchant list", async () => {
    const sources = getShopSources({}, { ...live, SHOP_LIVE_CATALOGUE: JSON.stringify({ version: 2, merchants: ["shop.example"], items: [item()] }) });
    expect(sources.mode).toBe("live");
    expect(sources.provider.id).toBe("channel3");
    expect(sources.approvedMerchants).toEqual(["shop.example"]);
    const colourway = { provider: "channel3", productId: "p1", variantId: "p1", category: "tops", status: "active", addedBy: "owner", addedAt: at };
    expect(await sources.catalogue.listColourways()).toEqual([colourway]);
    expect(await sources.curation.getDecision("p1")).toMatchObject({ status: "approved", seasons: ["warm-autumn"], synthetic: false, evidence });
    await expect(sources.catalogue.saveColourway(colourway as never)).rejects.toThrow(/read-only/);
  });

  it("round-trips through the compact form, keeping only owned fields and dropping unreviewed colourways", async () => {
    const { compactLiveCatalogue, expandLiveCatalogue } = await import("@/lib/shop/live-catalogue");
    const expanded = expandLiveCatalogue({ version: 2, merchants: ["m"], items: [item(), item({ 0: "p2", 1: "p2", 5: "rejected", 6: [], 7: false, 8: false, 10: "ambiguous", 11: "Reads near-black" })] })!;
    const unreviewed = { ...expanded.colourways[0], variantId: "p3", productId: "p3" };
    const compact = compactLiveCatalogue([...expanded.colourways, unreviewed], expanded.decisions, ["m"]);
    expect(compact.items).toHaveLength(2);
    expect(expandLiveCatalogue(JSON.parse(JSON.stringify(compact)))).toEqual(expanded);
    expect(JSON.stringify(compact)).not.toMatch(/https?:|#[0-9a-f]{6}|price|title/i);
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
