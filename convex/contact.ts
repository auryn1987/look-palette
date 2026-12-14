import { v } from "convex/values";
import { mutation } from "./_generated/server";
import { FORM_RATE_LIMITS, parseContact } from "./formModel";
import { consume } from "./rateLimits";
import { requireFormCaller } from "./serverAuth";

async function sha256Hex(value: string) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/**
 * A contact-form message. Limits are counted before the input is checked, as
 * in waitlist.ts. The same email and message again within
 * `contactDuplicateWindowMs` is answered as sent but not stored twice; the
 * fingerprint is a hash, kept in `rateLimits` and purged with it.
 */
export const submit = mutation({
  args: {
    serverSecret: v.optional(v.string()),
    clientKey: v.optional(v.string()),
    firstName: v.string(),
    lastName: v.string(),
    email: v.string(),
    message: v.string(),
  },
  handler: async (ctx, { serverSecret, clientKey, ...input }) => {
    requireFormCaller(serverSecret, clientKey);

    const now = Date.now();
    if (clientKey && !(await consume(ctx, `contact:client:${clientKey}`, FORM_RATE_LIMITS.contactPerClient, now))) {
      return { outcome: "rate-limited" as const };
    }
    if (!(await consume(ctx, "contact:global", FORM_RATE_LIMITS.contactGlobal, now))) {
      return { outcome: "rate-limited" as const };
    }

    const parsed = parseContact(input);
    if (!parsed.ok) return { outcome: "invalid" as const };

    const fingerprint = await sha256Hex(`${parsed.value.email}\n${parsed.value.message}`);
    const duplicateWindow = { max: 1, windowMs: FORM_RATE_LIMITS.contactDuplicateWindowMs };
    if (await consume(ctx, `contact:message:${fingerprint}`, duplicateWindow, now)) {
      await ctx.db.insert("contactMessages", parsed.value);
    }

    return { outcome: "accepted" as const };
  },
});
