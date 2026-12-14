// @vitest-environment edge-runtime
import { convexTest } from "convex-test";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { api } from "../convex/_generated/api";
import { USAGE_CEILINGS } from "../convex/providerUsage";
import schema from "../convex/schema";
import { createChannel3Provider } from "@/lib/shop/channel3";
import { createMemoryStores } from "@/lib/shop/store/memory";
import { type ConvexUsageTransport, createConvexUsageGuard } from "@/lib/shop/usage";
import type { AnyCall } from "./newsletter/helpers";

/*
 * T15.4 step D: persistent provider usage limits (convex/providerUsage.ts)
 * and the website's fail-closed guard.
 */

const SECRET = "test-server-secret-0123456789abcdef0123456789";
const modules = import.meta.glob(["../convex/**/*.{js,ts}", "!../convex/**/*.d.ts"]);
const ENV = ["SHOP_PROVIDER_ENABLED", "SHOP_DAILY_REQUEST_LIMIT", "SHOP_MONTHLY_CREDIT_LIMIT"];

function backend(env: Record<string, string> = { SHOP_PROVIDER_ENABLED: "true" }) {
  process.env.CONVEX_SERVER_SECRET = SECRET;
  for (const name of ENV) delete process.env[name];
  Object.assign(process.env, env);
  return convexTest(schema, modules);
}
type T = ReturnType<typeof backend>;

const reserve = (t: T, kind: "detail" | "discovery" = "detail", remainingFreeCredits?: number) =>
  t.mutation(api.providerUsage.reserve, { serverSecret: SECRET, provider: "channel3", kind, ...(remainingFreeCredits === undefined ? {} : { remainingFreeCredits }) });
const status = (t: T) => t.query(api.providerUsage.status, { serverSecret: SECRET, provider: "channel3" });
const tick = (ms = 1_000) => vi.advanceTimersByTime(ms);

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-14T10:00:00.000Z"));
});
afterEach(() => {
  vi.useRealTimers();
  for (const name of ENV) delete process.env[name];
});

describe("provider usage limits (Convex)", () => {
  it("refuses everything while the kill switch is off (the default)", async () => {
    for (const env of <Record<string, string>[]>[{}, { SHOP_PROVIDER_ENABLED: "false" }, { SHOP_PROVIDER_ENABLED: "TRUE" }, { SHOP_PROVIDER_ENABLED: "1" }]) {
      const t = backend(env);
      expect(await reserve(t)).toEqual({ ok: false, reason: "disabled" });
      expect((await status(t)).enabled).toBe(false);
    }
  });

  it("refuses everything when a limit is invalid or above the free allowance, rather than guessing", async () => {
    for (const env of <Record<string, string>[]>[
      { SHOP_DAILY_REQUEST_LIMIT: "abc" }, { SHOP_DAILY_REQUEST_LIMIT: "-1" }, { SHOP_DAILY_REQUEST_LIMIT: "1.5" },
      { SHOP_DAILY_REQUEST_LIMIT: String(USAGE_CEILINGS.dailyRequests + 1) },
      { SHOP_MONTHLY_CREDIT_LIMIT: String(USAGE_CEILINGS.monthlyCredits + 1) },
    ]) {
      expect(await reserve(backend({ SHOP_PROVIDER_ENABLED: "true", ...env })), JSON.stringify(env)).toEqual({ ok: false, reason: "misconfigured" });
    }
  });

  it("uses the approved pilot limits by default", async () => {
    expect(await status(backend())).toMatchObject({ enabled: true, dailyRequests: { used: 0, limit: 8_000 }, monthlyCredits: { used: 0, limit: 200 } });
  });

  it("counts every request against the UTC day and stops at the limit, without counting refusals", async () => {
    const t = backend({ SHOP_PROVIDER_ENABLED: "true", SHOP_DAILY_REQUEST_LIMIT: "3" });
    for (let i = 0; i < 3; i += 1) expect(await reserve(t)).toEqual({ ok: true });
    expect(await reserve(t)).toEqual({ ok: false, reason: "daily" });
    tick();
    expect(await reserve(t)).toEqual({ ok: false, reason: "daily" });
    expect((await status(t)).dailyRequests.used).toBe(3);
    vi.setSystemTime(new Date("2026-12-15T00:00:00.000Z"));
    expect(await reserve(t)).toEqual({ ok: true });
    expect((await status(t)).dailyRequests.used).toBe(1);
  });

  it("allows at most five requests a second across callers", async () => {
    const t = backend();
    for (let i = 0; i < 5; i += 1) expect((await reserve(t)).ok).toBe(true);
    expect(await reserve(t)).toEqual({ ok: false, reason: "per-second" });
    tick(999);
    expect(await reserve(t)).toEqual({ ok: false, reason: "per-second" });
    tick(1);
    expect((await reserve(t)).ok).toBe(true);
  });

  it("never gives the last slot twice to concurrent callers", async () => {
    const t = backend({ SHOP_PROVIDER_ENABLED: "true", SHOP_DAILY_REQUEST_LIMIT: "4" });
    const results = await Promise.all(Array.from({ length: 10 }, () => reserve(t)));
    expect(results.filter((r) => r.ok)).toHaveLength(4);
    expect((await status(t)).dailyRequests.used).toBe(4);
  });

  it("allows paid search only with free credits remaining and within the monthly credit limit", async () => {
    const t = backend({ SHOP_PROVIDER_ENABLED: "true", SHOP_MONTHLY_CREDIT_LIMIT: "2" });
    expect(await reserve(t, "discovery")).toEqual({ ok: false, reason: "no-free-credits" });
    expect(await reserve(t, "discovery", 0)).toEqual({ ok: false, reason: "no-free-credits" });
    expect(await reserve(t, "discovery", 500)).toEqual({ ok: true });
    expect(await reserve(t, "discovery", 499)).toEqual({ ok: true });
    expect(await reserve(t, "discovery", 498)).toEqual({ ok: false, reason: "monthly" });
    // Each search is also a request.
    expect(await status(t)).toMatchObject({ dailyRequests: { used: 2 }, monthlyCredits: { used: 2, limit: 2 } });
    vi.setSystemTime(new Date("2027-01-01T00:00:00.000Z"));
    expect(await reserve(t, "discovery", 1000)).toEqual({ ok: true });
  });

  it("pauses every caller after a 429 until Retry-After has passed, at most an hour", async () => {
    const t = backend();
    await t.mutation(api.providerUsage.pause, { serverSecret: SECRET, provider: "channel3", seconds: 8 });
    expect(await reserve(t)).toEqual({ ok: false, reason: "paused" });
    tick(7_999);
    expect(await reserve(t)).toEqual({ ok: false, reason: "paused" });
    tick(1);
    expect(await reserve(t)).toEqual({ ok: true });
    await t.mutation(api.providerUsage.pause, { serverSecret: SECRET, provider: "channel3", seconds: 86_400 });
    tick(3_600_000);
    expect((await reserve(t)).ok).toBe(true);
  });

  it("requires the server secret for every usage function", async () => {
    const t = backend();
    const calls = [
      () => (t.mutation as AnyCall)(api.providerUsage.reserve, { provider: "channel3", kind: "detail" }),
      () => t.mutation(api.providerUsage.reserve, { serverSecret: `${SECRET}x`, provider: "channel3", kind: "detail" }),
      () => t.mutation(api.providerUsage.pause, { serverSecret: "", provider: "channel3", seconds: 5 }),
      () => t.query(api.providerUsage.status, { serverSecret: "wrong-but-long-enough-0123456789abcdef", provider: "channel3" }),
    ];
    for (const call of calls) await expect(call()).rejects.toThrow();
    expect(await t.run((ctx) => ctx.db.query("providerUsage").collect())).toEqual([]);
  });

  it("stores only provider, period and counts", async () => {
    const t = backend();
    await reserve(t);
    await reserve(t, "discovery", 10);
    await t.mutation(api.providerUsage.pause, { serverSecret: SECRET, provider: "channel3", seconds: 1 });
    const rows = await t.run((ctx) => ctx.db.query("providerUsage").collect());
    expect(rows.map((r) => r.key).sort()).toEqual(["channel3:credits:2026-12", "channel3:pause", "channel3:per-second", "channel3:requests:2026-12-14"]);
    for (const r of rows) expect(Object.keys(r).filter((k) => !k.startsWith("_")).sort()).toEqual(expect.arrayContaining(["count", "key"]));
  });
});

describe("website usage guard", () => {
  const transportFor = (t: T): ConvexUsageTransport => (ref, args) => (t.mutation as AnyCall)(ref, { ...args, serverSecret: SECRET });

  it("reserves through Convex and fails closed on any error", async () => {
    const guard = createConvexUsageGuard(transportFor(backend()));
    expect(await guard.reserve("detail")).toBe(true);
    expect(await createConvexUsageGuard(transportFor(backend({}))).reserve("detail")).toBe(false);
    expect(await createConvexUsageGuard(async () => { throw new Error("offline"); }).reserve("detail")).toBe(false);
    await expect(createConvexUsageGuard(async () => { throw new Error("offline"); }).pause(5)).resolves.toBeUndefined();
  });

  it("never reserves paid search from website traffic", async () => {
    const mutation = vi.fn();
    expect(await createConvexUsageGuard(mutation as unknown as ConvexUsageTransport).reserve("discovery", 999)).toBe(false);
    expect(mutation).not.toHaveBeenCalled();
  });

  it("stops the Channel3 provider before any request while the kill switch is off", async () => {
    const stores = createMemoryStores(undefined, { policy: { storableProviders: ["fixtures", "channel3"] } });
    await stores.catalogue.saveColourway({ provider: "channel3", productId: "syn-1", variantId: "syn-1", category: "tops", status: "active", addedBy: "t", addedAt: "2026-12-14T00:00:00.000Z" });
    const transport = vi.fn(async () => new Response(null, { status: 404 }));
    const provider = createChannel3Provider({ transport, catalogue: stores.catalogue, usage: createConvexUsageGuard(transportFor(backend({}))) });
    expect(await provider.getProduct("syn-1", ["syn-1"])).toBeNull();
    expect(transport).not.toHaveBeenCalled();
  });
});
