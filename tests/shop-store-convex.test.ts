// @vitest-environment edge-runtime
import { convexTest } from "convex-test";
import { describe, expect, it } from "vitest";
import { api } from "../convex/_generated/api";
import schema from "../convex/schema";
import { fixtureSnapshot } from "@/lib/shop/fixture-store";
import { type ConvexShopTransport, createConvexStores } from "@/lib/shop/store/convex";
import type { StoreSnapshot } from "@/lib/shop/store/memory";
import { StoreError } from "@/lib/shop/store/types";
import type { AnyCall } from "./newsletter/helpers";
import { approve, at, camel, colourway, storeContract } from "./shop-store-contract";

/*
 * T15.4 step B: the Convex catalogue and curation stores (convex/shop.ts)
 * through the website adapter, against the same contract as the in-memory
 * stores; then the functions called directly, as a caller that skips the
 * website would.
 */

const SECRET = "test-server-secret-0123456789abcdef0123456789";
const modules = import.meta.glob(["../convex/**/*.{js,ts}", "!../convex/**/*.d.ts"]);

function backend() {
  process.env.CONVEX_SERVER_SECRET = SECRET;
  delete process.env.CONVEX_SERVER_SECRET_PREVIOUS;
  // The shop needs neither switch: its functions always require the secret.
  delete process.env.NEWSLETTER_BACKEND_ENABLED;
  delete process.env.FORM_AUTH_REQUIRED;
  return convexTest(schema, modules);
}

function stores(t: ReturnType<typeof backend>) {
  const transport: ConvexShopTransport = {
    query: (ref, args) => (t.query as AnyCall)(ref, { ...args, serverSecret: SECRET }),
    mutation: (ref, args) => (t.mutation as AnyCall)(ref, { ...args, serverSecret: SECRET }),
  };
  return createConvexStores(transport);
}

storeContract(
  "convex",
  async (snapshot?: StoreSnapshot) => {
    const created = stores(backend());
    if (snapshot) await created.importSnapshot(snapshot);
    return created;
  },
  { callerSetsPolicy: false },
);

describe("convex shop functions, called directly", () => {
  const reads = {
    listColourways: {}, getColourway: { variantId: camel.id }, getDecision: { variantId: camel.id },
    listDecisions: {}, history: {}, exportSnapshot: {},
  } as const;
  const writes = {
    saveColourway: { colourway: colourway() },
    retireColourway: { variantId: camel.id, by: "x", at },
    recordDecision: { decision: approve(), by: "x", at },
    clearDecision: { variantId: camel.id, by: "x", at },
    importSnapshot: { snapshot: { version: 1, colourways: [], decisions: [], history: [] } },
  } as const;

  // The list of public functions is checked in forms-convex.test.ts.
  it("all refuse a missing, wrong or short secret, and fail closed without one configured", async () => {
    const t = backend();
    const call = (name: string, args: object) =>
      name in reads
        ? (t.query as AnyCall)((api.shop as Record<string, unknown>)[name], args)
        : (t.mutation as AnyCall)((api.shop as Record<string, unknown>)[name], args);
    for (const [name, args] of Object.entries({ ...reads, ...writes })) {
      await expect(call(name, args), `${name} without secret`).rejects.toThrow();
      await expect(call(name, { ...args, serverSecret: `${SECRET}x` }), `${name} wrong`).rejects.toThrow(/Unauthorized/);
      await expect(call(name, { ...args, serverSecret: "" }), `${name} empty`).rejects.toThrow(/Unauthorized/);
    }
    delete process.env.CONVEX_SERVER_SECRET;
    await expect(call("listColourways", { serverSecret: SECRET })).rejects.toThrow(/Unauthorized/);
    await expect(call("saveColourway", { ...writes.saveColourway, serverSecret: SECRET })).rejects.toThrow(/Unauthorized/);
  });

  it("refuse provider records on the server, whatever the caller's policy", async () => {
    const t = backend();
    await expect(
      t.mutation(api.shop.saveColourway, { serverSecret: SECRET, colourway: colourway({ provider: "channel3" }) }),
    ).rejects.toThrow(/retention is permitted in writing/);
    await expect(
      t.mutation(api.shop.importSnapshot, {
        serverSecret: SECRET,
        snapshot: { version: 1, colourways: [colourway({ provider: "channel3" })], decisions: [], history: [] },
      }),
    ).rejects.toThrow(/retention is permitted in writing/);
    expect(await t.run((ctx) => ctx.db.query("shopColourways").collect())).toEqual([]);
  });

  it("refuse provider-derived fields at the argument boundary", async () => {
    const t = backend();
    await expect(
      t.mutation(api.shop.saveColourway, { serverSecret: SECRET, colourway: { ...colourway(), title: "Coat" } } as never),
    ).rejects.toThrow();
    await t.mutation(api.shop.saveColourway, { serverSecret: SECRET, colourway: colourway() });
    await expect(
      t.mutation(api.shop.recordDecision, { serverSecret: SECRET, decision: { ...approve(), hex: "#a1b2c3" }, by: "x", at } as never),
    ).rejects.toThrow();
    expect(await t.run((ctx) => ctx.db.query("shopDecisions").collect())).toEqual([]);
  });

  it("apply the review rules to direct writes, not only through the website", async () => {
    const t = backend();
    await t.mutation(api.shop.saveColourway, { serverSecret: SECRET, colourway: colourway() });
    for (const decision of [approve([]), { ...approve(), synthetic: false }, { ...approve(), evidence: "plain" }, { ...approve(), seasons: ["winter"] }]) {
      await expect(t.mutation(api.shop.recordDecision, { serverSecret: SECRET, decision, by: "x", at })).rejects.toThrow();
    }
    await expect(t.mutation(api.shop.recordDecision, { serverSecret: SECRET, decision: approve(), by: " ", at })).rejects.toThrow(/reviewer or date/);
    expect(await t.run((ctx) => ctx.db.query("shopCurationEvents").collect())).toEqual([]);
  });

  it("keep shop records apart from forms and the newsletter", async () => {
    const t = backend();
    await stores(t).importSnapshot(fixtureSnapshot);
    for (const table of ["waitlist", "contactMessages", "subscribers", "subscriberEvents", "rateLimits"] as const) {
      expect(await t.run((ctx) => ctx.db.query(table).collect()), table).toEqual([]);
    }
  });

  it("load the synthetic fixture store once, unchanged", async () => {
    const t = backend();
    const convex = stores(t);
    await convex.importSnapshot(fixtureSnapshot);
    expect(await convex.snapshot()).toEqual(fixtureSnapshot);
    await expect(convex.importSnapshot(fixtureSnapshot)).rejects.toThrow(StoreError);
    await expect(convex.importSnapshot(fixtureSnapshot)).rejects.toThrow(/not empty/);
  });
});
