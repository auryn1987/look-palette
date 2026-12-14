import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { FORM_RATE_LIMITS, parseWaitlist } from "./formModel";
import { consume } from "./rateLimits";
import { requireFormCaller } from "./serverAuth";

/**
 * A shopping-updates waitlist signup. The result never says whether the
 * address was already listed (T14.6 B1): new and repeat signups both return
 * "accepted". Limits are counted before the input is checked, and invalid
 * input returns an outcome rather than throwing (which would undo the count),
 * so invalid calls count too.
 */
export const subscribe = mutation({
  args: {
    serverSecret: v.optional(v.string()),
    clientKey: v.optional(v.string()),
    email: v.string(),
    source: v.optional(v.string()),
    utmSource: v.optional(v.string()),
    utmMedium: v.optional(v.string()),
    utmCampaign: v.optional(v.string()),
    utmContent: v.optional(v.string()),
  },
  handler: async (ctx, { serverSecret, clientKey, ...input }) => {
    requireFormCaller(serverSecret, clientKey);

    const now = Date.now();
    // Calls without a client key (only while FORM_AUTH_REQUIRED is off) get
    // the global limit alone.
    if (clientKey && !(await consume(ctx, `waitlist:client:${clientKey}`, FORM_RATE_LIMITS.waitlistPerClient, now))) {
      return { outcome: "rate-limited" as const };
    }
    if (!(await consume(ctx, "waitlist:global", FORM_RATE_LIMITS.waitlistGlobal, now))) {
      return { outcome: "rate-limited" as const };
    }

    const parsed = parseWaitlist(input);
    if (!parsed.ok) return { outcome: "invalid" as const };

    const existing = await ctx.db
      .query("waitlist")
      .withIndex("by_email", (q) => q.eq("email", parsed.value.email))
      .unique();
    if (!existing) await ctx.db.insert("waitlist", parsed.value);

    return { outcome: "accepted" as const };
  },
});
