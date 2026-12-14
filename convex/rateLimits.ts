import { internal } from "./_generated/api";
import { type MutationCtx, internalMutation } from "./_generated/server";

/*
 * Fixed-window counters in the `rateLimits` table, shared by every Worker
 * instance and every caller. Keys hold keyed hashes (client keys, contact
 * fingerprints), never raw IP addresses or message text.
 */

export type RateLimit = { max: number; windowMs: number };

/** Rows whose window started longer ago than this are deleted (hourly, convex/crons.ts). */
export const RATE_LIMIT_RETENTION_MS = 2 * 60 * 60 * 1000;

const PURGE_BATCH = 500;

/**
 * Counts one request against `key`. Returns false, without counting, when the
 * limit is already reached. Mutations are serialisable transactions, so
 * concurrent requests cannot both take the last slot.
 */
export async function consume(ctx: MutationCtx, key: string, { max, windowMs }: RateLimit, now: number) {
  const existing = await ctx.db
    .query("rateLimits")
    .withIndex("by_key", (q) => q.eq("key", key))
    .unique();

  if (!existing || now - existing.windowStart >= windowMs) {
    if (existing) {
      await ctx.db.patch(existing._id, { windowStart: now, count: 1 });
    } else {
      await ctx.db.insert("rateLimits", { key, windowStart: now, count: 1 });
    }
    return true;
  }

  if (existing.count >= max) return false;
  await ctx.db.patch(existing._id, { count: existing.count + 1 });
  return true;
}

/** Deletes rows whose window ended long ago; continues at once if there are more. */
export const purgeExpired = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - RATE_LIMIT_RETENTION_MS;
    const expired = await ctx.db
      .query("rateLimits")
      .withIndex("by_window_start", (q) => q.lt("windowStart", cutoff))
      .take(PURGE_BATCH);
    for (const row of expired) await ctx.db.delete(row._id);
    if (expired.length === PURGE_BATCH) await ctx.scheduler.runAfter(0, internal.rateLimits.purgeExpired, {});
    return expired.length;
  },
});
