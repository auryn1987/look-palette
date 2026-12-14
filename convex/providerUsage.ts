import { v } from "convex/values";
import { type MutationCtx, type QueryCtx, mutation, query } from "./_generated/server";
import { requireServer } from "./serverAuth";

/*
 * Shopping provider usage limits (T15.4 step D). Every outbound provider
 * request, including any retry, is reserved here first; a refused
 * reservation means "don't call". Mutations are serialisable transactions,
 * so concurrent Worker instances cannot both take the last slot.
 *
 * Deployment environment variables (all server-side):
 * - SHOP_PROVIDER_ENABLED: "true" allows reservations. Anything else, or
 *   unset, refuses every one: the kill switch, off by default.
 * - SHOP_DAILY_REQUEST_LIMIT, SHOP_MONTHLY_CREDIT_LIMIT: optional whole
 *   numbers, never above the ceilings below. Invalid values refuse every
 *   reservation rather than fall back to a default.
 *
 * Records hold only the provider, the period and counts: nothing about
 * visitors.
 */

export const USAGE_PROVIDERS = ["channel3"] as const;

/**
 * Channel3's documented daily request quota and monthly free credits: limits
 * can never exceed them. These counters see only this application's requests,
 * not other use of the account, so they keep our own use inside the free
 * allowance but can't guarantee the account is never charged.
 */
export const USAGE_CEILINGS = { dailyRequests: 10_000, monthlyCredits: 1_000, perSecond: 5 } as const;
/** The approved pilot limits (T15.0): 8,000 requests a day, 200 search credits a month, 5 requests a second. */
export const USAGE_DEFAULTS = { dailyRequests: 8_000, monthlyCredits: 200, perSecond: 5 } as const;
/** Longest pause a provider's Retry-After can impose. */
const MAX_PAUSE_SECONDS = 3_600;

const providerValidator = v.union(...USAGE_PROVIDERS.map((provider) => v.literal(provider)));
type Provider = (typeof USAGE_PROVIDERS)[number];

export type UsageRefusal = "disabled" | "misconfigured" | "paused" | "per-second" | "daily" | "monthly" | "no-free-credits";

function limitFromEnv(name: string, fallback: number, ceiling: number): number | null {
  const raw = process.env[name];
  if (raw === undefined || raw === "") return fallback;
  if (!/^\d+$/.test(raw.trim())) return null;
  const value = Number(raw.trim());
  return Number.isSafeInteger(value) && value <= ceiling ? value : null;
}

/** The limits in force, or null when the kill switch is off or a limit is misconfigured. */
function limits(): { dailyRequests: number; monthlyCredits: number; perSecond: number } | "disabled" | "misconfigured" {
  if (process.env.SHOP_PROVIDER_ENABLED !== "true") return "disabled";
  const dailyRequests = limitFromEnv("SHOP_DAILY_REQUEST_LIMIT", USAGE_DEFAULTS.dailyRequests, USAGE_CEILINGS.dailyRequests);
  const monthlyCredits = limitFromEnv("SHOP_MONTHLY_CREDIT_LIMIT", USAGE_DEFAULTS.monthlyCredits, USAGE_CEILINGS.monthlyCredits);
  if (dailyRequests === null || monthlyCredits === null) return "misconfigured";
  return { dailyRequests, monthlyCredits, perSecond: USAGE_DEFAULTS.perSecond };
}

/** Counter keys: calendar day and month in UTC, as the provider counts them. */
function keys(provider: Provider, now: number) {
  const day = new Date(now).toISOString().slice(0, 10);
  return {
    day: `${provider}:requests:${day}`,
    month: `${provider}:credits:${day.slice(0, 7)}`,
    second: `${provider}:per-second`,
    pause: `${provider}:pause`,
  };
}

async function row(ctx: QueryCtx | MutationCtx, key: string) {
  return ctx.db.query("providerUsage").withIndex("by_key", (q) => q.eq("key", key)).unique();
}

async function setCount(ctx: MutationCtx, key: string, fields: { count: number; windowStart?: number }) {
  const existing = await row(ctx, key);
  if (existing) await ctx.db.patch(existing._id, fields);
  else await ctx.db.insert("providerUsage", { key, ...fields });
}

/**
 * Reserves one outbound request (`detail`: free product detail) or one paid
 * search (`discovery`: also one credit, only with free credits remaining on
 * the account, as checked by the operator). Counts only when every limit
 * allows it.
 */
export const reserve = mutation({
  args: {
    serverSecret: v.string(),
    provider: providerValidator,
    kind: v.union(v.literal("detail"), v.literal("discovery")),
    remainingFreeCredits: v.optional(v.number()),
  },
  handler: async (ctx, { serverSecret, provider, kind, remainingFreeCredits }): Promise<{ ok: true } | { ok: false; reason: UsageRefusal }> => {
    requireServer(serverSecret);
    const limit = limits();
    if (typeof limit === "string") return { ok: false, reason: limit };

    const now = Date.now();
    const key = keys(provider, now);
    const pause = await row(ctx, key.pause);
    if (pause?.until && now < pause.until) return { ok: false, reason: "paused" };

    const second = await row(ctx, key.second);
    const sameSecond = second?.windowStart !== undefined && now - second.windowStart < 1_000;
    if (sameSecond && second!.count >= limit.perSecond) return { ok: false, reason: "per-second" };

    const day = await row(ctx, key.day);
    if ((day?.count ?? 0) >= limit.dailyRequests) return { ok: false, reason: "daily" };

    const month = await row(ctx, key.month);
    if (kind === "discovery") {
      if (!Number.isSafeInteger(remainingFreeCredits) || remainingFreeCredits! < 1) return { ok: false, reason: "no-free-credits" };
      if ((month?.count ?? 0) >= limit.monthlyCredits) return { ok: false, reason: "monthly" };
    }

    await setCount(ctx, key.second, sameSecond ? { count: second!.count + 1, windowStart: second!.windowStart } : { count: 1, windowStart: now });
    await setCount(ctx, key.day, { count: (day?.count ?? 0) + 1 });
    if (kind === "discovery") await setCount(ctx, key.month, { count: (month?.count ?? 0) + 1 });
    return { ok: true };
  },
});

/** The provider answered 429: no reservations until Retry-After has passed (capped at an hour). */
export const pause = mutation({
  args: { serverSecret: v.string(), provider: providerValidator, seconds: v.number() },
  handler: async (ctx, { serverSecret, provider, seconds }) => {
    requireServer(serverSecret);
    if (!Number.isFinite(seconds) || seconds <= 0) return;
    const now = Date.now();
    const key = keys(provider, now).pause;
    const until = now + Math.min(seconds, MAX_PAUSE_SECONDS) * 1_000;
    const existing = await row(ctx, key);
    if (existing) await ctx.db.patch(existing._id, { until: Math.max(existing.until ?? 0, until) });
    else await ctx.db.insert("providerUsage", { key, count: 0, until });
  },
});

/** Today's requests and this month's credits against their limits, for monitoring. */
export const status = query({
  args: { serverSecret: v.string(), provider: providerValidator },
  handler: async (ctx, { serverSecret, provider }) => {
    requireServer(serverSecret);
    const now = Date.now();
    const key = keys(provider, now);
    const limit = limits();
    const pause = await row(ctx, key.pause);
    return {
      enabled: typeof limit !== "string",
      state: typeof limit === "string" ? limit : "enabled",
      dailyRequests: { used: (await row(ctx, key.day))?.count ?? 0, limit: typeof limit === "string" ? 0 : limit.dailyRequests },
      monthlyCredits: { used: (await row(ctx, key.month))?.count ?? 0, limit: typeof limit === "string" ? 0 : limit.monthlyCredits },
      pausedUntil: pause?.until && pause.until > now ? new Date(pause.until).toISOString() : null,
    };
  },
});
