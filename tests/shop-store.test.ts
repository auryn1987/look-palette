import { describe, expect, it } from "vitest";
import { fixtureSnapshot, getFixtureStores } from "@/lib/shop/fixture-store";
import { fixtureProducts } from "@/lib/shop/fixtures";
import { createMemoryStores } from "@/lib/shop/store/memory";
import { at, camel, colourway, storeContract } from "./shop-store-contract";
import { rejectionReasonKeys, shopCategorySlugs, shopSeasons } from "../convex/shopModel";
import { seasonSlugs } from "@/lib/seasons";
import { shopCategories } from "@/lib/shop/categories";
import { rejectionReasons } from "@/lib/shop/curation";
import { getConvexStores } from "@/lib/shop/store/convex";

storeContract("memory", async (snapshot, policy) => createMemoryStores(snapshot, { policy }), { callerSetsPolicy: true });

describe("synthetic fixture store", () => {
  it("is read-only in the app", async () => {
    const { catalogue, curation } = getFixtureStores();
    await expect(catalogue.saveColourway(colourway())).rejects.toThrow(/read-only/);
    await expect(curation.clearDecision(camel.id, "x", at)).rejects.toThrow(/read-only/);
  });

  it("holds only synthetic fixture records, with no provider-derived data", () => {
    expect(fixtureSnapshot.colourways.every((c) => c.provider === "fixtures")).toBe(true);
    expect(fixtureSnapshot.decisions.every((d) => d.synthetic && /^v1:[0-9a-f]{16}$/.test(d.evidence))).toBe(true);
    expect(JSON.stringify(fixtureSnapshot)).not.toMatch(/#[0-9a-f]{6}|https?:|price|title/i);
  });

  it("catalogues every fixture colourway exactly once", () => {
    const ids = fixtureSnapshot.colourways.map((c) => c.variantId);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.sort()).toEqual(fixtureProducts.flatMap((p) => p.variants.map((v) => v.id)).sort());
  });
});

describe("rules shared with Convex (convex/shopModel.ts)", () => {
  it("use the website's seasons, categories and rejection reasons", () => {
    expect([...shopSeasons].sort()).toEqual([...seasonSlugs].sort());
    expect(shopCategorySlugs).toEqual(Object.keys(shopCategories));
    expect([...rejectionReasonKeys].sort()).toEqual(Object.keys(rejectionReasons).sort());
  });

  it("need a Convex URL and server secret before Convex stores are created", () => {
    const secret = "s".repeat(32);
    expect(getConvexStores({ CONVEX_URL: "https://dev-example.convex.cloud" })).toBeNull();
    expect(getConvexStores({ CONVEX_SERVER_SECRET: secret })).toBeNull();
    expect(getConvexStores({ CONVEX_URL: "https://dev-example.convex.cloud", CONVEX_SERVER_SECRET: "short" })).toBeNull();
    expect(getConvexStores({ CONVEX_URL: "https://dev-example.convex.cloud", CONVEX_SERVER_SECRET: secret })).not.toBeNull();
  });
});
