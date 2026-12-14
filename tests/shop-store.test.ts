import { describe, expect, it } from "vitest";
import { buildDecision } from "@/lib/shop/curation";
import { fixtureSnapshot, getFixtureStores } from "@/lib/shop/fixture-store";
import { fixtureProducts } from "@/lib/shop/fixtures";
import { type MemoryStores, type StoreSnapshot, createMemoryStores } from "@/lib/shop/store/memory";
import { type CuratedColourway, type RetentionPolicy, StoreError } from "@/lib/shop/store/types";

const camel = fixtureProducts.flatMap((p) => p.variants).find((v) => v.id === "fx-wool-coat--camel")!;
const at = "2026-12-14T12:00:00.000Z";
const colourway = (overrides: Partial<CuratedColourway> = {}): CuratedColourway => ({
  provider: "fixtures",
  productId: camel.productId,
  variantId: camel.id,
  category: "outerwear",
  status: "active",
  addedBy: "tester",
  addedAt: at,
  ...overrides,
});
const approve = (seasons = ["warm-autumn"]) =>
  buildDecision(camel, { action: "approve", seasons, checks: { imagery: true, colour: true }, suggestionsViewed: false }, { reviewer: "tester", reviewedAt: at, synthetic: true }).decision;

/**
 * The contract every catalogue/curation store adapter must meet. The Convex
 * adapter (T15.4 step B) runs the same suite.
 */
function storeContract(name: string, create: (snapshot?: StoreSnapshot, policy?: RetentionPolicy) => MemoryStores) {
  describe(`${name} store contract`, () => {
    it("stores, lists and retires curated colourways", async () => {
      const { catalogue } = create();
      await catalogue.saveColourway(colourway());
      expect(await catalogue.listColourways()).toEqual([colourway()]);
      expect(await catalogue.listColourways({ category: "tops" })).toEqual([]);
      await catalogue.retireColourway(camel.id, "tester", at);
      expect(await catalogue.listColourways()).toEqual([]);
      expect((await catalogue.getColourway(camel.id))?.status).toBe("retired");
    });

    it("refuses records from a provider without retention permission", async () => {
      const { catalogue } = create();
      await expect(catalogue.saveColourway(colourway({ provider: "channel3" }))).rejects.toThrow(/retention is permitted in writing/);
      expect(await catalogue.listColourways()).toEqual([]);
    });

    it("refuses provider-derived fields such as titles, images, colours or offers", async () => {
      const { catalogue } = create();
      for (const extra of [{ title: "Coat" }, { imageUrl: "https://example.test/a.png" }, { colours: ["#a1b2c3"] }, { price: 99 }]) {
        await expect(catalogue.saveColourway({ ...colourway(), ...extra } as CuratedColourway)).rejects.toThrow(/Only owned colourway fields/);
      }
      await expect(
        (async () => {
          const { catalogue: c, curation } = create();
          await c.saveColourway(colourway());
          await curation.recordDecision({ ...approve(), hex: "#a1b2c3" } as never, "tester", at);
        })(),
      ).rejects.toThrow(/Only owned decision fields/);
    });

    it("curates only catalogued colourways, with valid decisions", async () => {
      const { catalogue, curation } = create();
      await expect(curation.recordDecision(approve(), "tester", at)).rejects.toThrow(/Only catalogued colourways/);
      await catalogue.saveColourway(colourway());
      await expect(curation.recordDecision(approve([]), "tester", at)).rejects.toThrow(/at least one season/);
      await curation.recordDecision(approve(), "tester", at);
      expect((await curation.getDecision(camel.id))?.seasons).toEqual(["warm-autumn"]);
      expect((await curation.ledger()).get(camel.id)?.status).toBe("approved");
    });

    it("keeps an append-only history of decisions, clears and retirements", async () => {
      const { catalogue, curation } = create();
      await catalogue.saveColourway(colourway());
      await curation.recordDecision(approve(["warm-autumn"]), "a", at);
      await curation.recordDecision(approve(["warm-autumn", "soft-autumn"]), "b", at);
      await curation.clearDecision(camel.id, "c", at);
      await catalogue.retireColourway(camel.id, "d", at);
      expect(await curation.getDecision(camel.id)).toBeNull();
      expect((await curation.history(camel.id)).map((e) => `${e.type}:${e.by}`)).toEqual(["decided:a", "decided:b", "cleared:c", "retired:d"]);
    });

    it("returns copies, so callers can't change stored records", async () => {
      const { catalogue } = create();
      await catalogue.saveColourway(colourway());
      const [listed] = await catalogue.listColourways();
      listed.status = "retired";
      expect((await catalogue.getColourway(camel.id))?.status).toBe("active");
    });

    it("round-trips through a snapshot", async () => {
      const first = create();
      await first.catalogue.saveColourway(colourway());
      await first.curation.recordDecision(approve(), "tester", at);
      const second = create(first.snapshot());
      expect(second.snapshot()).toEqual(first.snapshot());
    });

    it("rejects a snapshot that breaks the rules", () => {
      expect(() => create({ version: 1, colourways: [colourway({ provider: "channel3" })], decisions: [], history: [] })).toThrow(StoreError);
    });

    it("can store a provider once the policy allows it", async () => {
      const { catalogue } = create(undefined, { storableProviders: ["fixtures", "channel3"] });
      await catalogue.saveColourway(colourway({ provider: "channel3" }));
      expect(await catalogue.listColourways()).toHaveLength(1);
    });
  });
}

storeContract("memory", (snapshot, policy) => createMemoryStores(snapshot, { policy }));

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
