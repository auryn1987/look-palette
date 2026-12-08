import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { type MutationCtx, mutation, query } from "./_generated/server";
import {
  NEWSLETTER_CONSENT,
  type ProviderObservation,
  type SuppressionReason,
  decideSignup,
  isSignupSource,
  maskEmail,
  reconcile,
  recentRequests,
} from "./newsletterModel";
import { seasonValidator } from "./schema";
import { normalizeEmail } from "./validation";

/*
 * Newsletter subscriber functions. They are public Convex functions (the only
 * kind ConvexHttpClient can call), so every one requires the per-deployment
 * server secret, which only the website server holds. See
 * docs/BACKEND-SECURITY.md and docs/NEWSLETTER.md.
 */

const serverSecret = v.string();

function timingSafeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    diff |= (a.charCodeAt(index) || 0) ^ (b.charCodeAt(index) || 0);
  }
  return diff === 0;
}

/** Fails closed when the deployment has no secret configured. */
export function requireServer(secret: string) {
  const expected = process.env.CONVEX_SERVER_SECRET;
  if (!expected || expected.length < 32 || !timingSafeEqual(secret, expected)) {
    throw new ConvexError("Unauthorized.");
  }
}

export const RATE_LIMITS = {
  signupPerClient: { max: 5, windowMs: 15 * 60 * 1000 },
  signupGlobal: { max: 200, windowMs: 60 * 60 * 1000 },
  preferencesPerClient: { max: 20, windowMs: 15 * 60 * 1000 },
} as const;

/** Fixed-window counter. Returns false when the limit is already reached. */
async function consume(
  ctx: MutationCtx,
  key: string,
  { max, windowMs }: { max: number; windowMs: number },
  now: number,
) {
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

function requireClientKey(clientKey: string) {
  // A hex HMAC of the client IP, computed by the website server.
  if (!/^[a-f0-9]{64}$/.test(clientKey)) throw new ConvexError("Invalid request.");
}

function requireTokenHash(tokenHash: string) {
  if (!/^[a-f0-9]{64}$/.test(tokenHash)) throw new ConvexError("Invalid request.");
}

async function bySubscriberEmail(ctx: MutationCtx, email: string) {
  return ctx.db
    .query("subscribers")
    .withIndex("by_email", (q) => q.eq("email", email))
    .unique();
}

async function byTokenHash(ctx: MutationCtx, tokenHash: string) {
  return ctx.db
    .query("subscribers")
    .withIndex("by_preference_token", (q) => q.eq("preferenceTokenHash", tokenHash))
    .unique();
}

async function setOptOut(
  ctx: MutationCtx,
  subscriber: Doc<"subscribers">,
  status: "unsubscribed" | "suppressed",
  reason: SuppressionReason,
  source: string,
  now: number,
  extra: Partial<Doc<"subscribers">> = {},
) {
  await ctx.db.patch(subscriber._id, {
    status,
    statusChangedAt: now,
    suppressionReason: reason,
    providerConfirmationPending: undefined,
    updatedAt: now,
    ...extra,
  });
  await ctx.db.insert("subscriberEvents", {
    subscriberId: subscriber.subscriberId,
    type: status === "suppressed" ? "suppressed" : "unsubscribed",
    occurredAt: now,
    source,
    purpose: "newsletter",
    reason,
  });
}

/**
 * A signup from our form. The answer to the website never depends on whether
 * the address was already known: `send` only tells the server whether to ask
 * the provider for a confirmation email.
 */
export const requestSignup = mutation({
  args: {
    serverSecret,
    clientKey: v.string(),
    email: v.string(),
    season: seasonValidator,
    source: v.string(),
    consent: v.literal(true),
    consentTextVersion: v.string(),
    preferenceTokenHash: v.string(),
  },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    requireClientKey(args.clientKey);
    requireTokenHash(args.preferenceTokenHash);
    const email = normalizeEmail(args.email);
    if (email.length > 254) throw new ConvexError("Invalid email format.");
    if (!isSignupSource(args.source)) throw new ConvexError("Invalid signup source.");
    if (args.consentTextVersion !== NEWSLETTER_CONSENT.version) {
      throw new ConvexError("The consent wording has changed. Please reload the page.");
    }

    const now = Date.now();
    if (!(await consume(ctx, `signup:client:${args.clientKey}`, RATE_LIMITS.signupPerClient, now))) {
      return { outcome: "rate-limited" as const };
    }
    if (!(await consume(ctx, "signup:global", RATE_LIMITS.signupGlobal, now))) {
      return { outcome: "rate-limited" as const };
    }

    const existing = await bySubscriberEmail(ctx, email);
    const decision = decideSignup(existing, now);
    if (decision.action === "ignore") return { outcome: "accepted" as const, send: null };

    const consent = {
      consentPurpose: NEWSLETTER_CONSENT.purpose,
      consentTextVersion: args.consentTextVersion,
      consentSource: args.source,
      consentRequestedAt: now,
      consentConfirmedAt: undefined,
    };

    let subscriberId: string;
    if (!existing) {
      subscriberId = `sub_${crypto.randomUUID()}`;
      await ctx.db.insert("subscribers", {
        subscriberId,
        email,
        season: args.season,
        status: "pending",
        statusChangedAt: now,
        ...consent,
        confirmationRequests: [now],
        preferenceTokenHash: args.preferenceTokenHash,
        providerConfirmationPending: true,
        updatedAt: now,
      });
    } else {
      // Pending or unsubscribed: a new consent request. Until it is confirmed
      // the person is not emailable, whatever their earlier state.
      subscriberId = existing.subscriberId;
      await ctx.db.patch(existing._id, {
        season: args.season,
        status: "pending",
        statusChangedAt: now,
        suppressionReason: undefined,
        ...consent,
        confirmationRequests: [...recentRequests(existing.confirmationRequests, now), now],
        preferenceTokenHash: args.preferenceTokenHash,
        providerConfirmationPending: true,
        updatedAt: now,
      });
    }

    await ctx.db.insert("subscriberEvents", {
      subscriberId,
      type: "consent_requested",
      occurredAt: now,
      source: args.source,
      purpose: "newsletter",
      consentTextVersion: args.consentTextVersion,
      season: args.season,
    });

    return {
      outcome: "accepted" as const,
      send: { subscriberId, email, season: args.season },
    };
  },
});

/** Records whether the provider accepted the confirmation-email request. */
export const recordConfirmationRequest = mutation({
  args: {
    serverSecret,
    subscriberId: v.string(),
    provider: v.string(),
    delivered: v.boolean(),
  },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const subscriber = await ctx.db
      .query("subscribers")
      .withIndex("by_subscriber_id", (q) => q.eq("subscriberId", args.subscriberId))
      .unique();
    if (!subscriber || subscriber.status !== "pending") return;
    await ctx.db.patch(subscriber._id, {
      provider: args.provider,
      providerConfirmationPending: args.delivered ? undefined : true,
      updatedAt: Date.now(),
    });
  },
});

const observationValidator = v.union(
  v.object({ kind: v.literal("not-found") }),
  v.object({
    kind: v.literal("contact"),
    providerSubscriberId: v.string(),
    active: v.boolean(),
    blocked: v.boolean(),
    blockReason: v.optional(
      v.union(
        v.literal("unsubscribed"),
        v.literal("hard_bounce"),
        v.literal("spam_complaint"),
        v.literal("provider_blocked"),
      ),
    ),
  }),
);

/**
 * Applies the provider's current state of one contact, as read from the
 * provider API. Addresses we don't know are ignored: the provider never
 * creates Look Palette subscribers.
 */
export const applyProviderObservation = mutation({
  args: {
    serverSecret,
    email: v.string(),
    provider: v.string(),
    observation: observationValidator,
  },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const email = normalizeEmail(args.email);
    const subscriber = await bySubscriberEmail(ctx, email);
    if (!subscriber) return { change: "unknown" as const };

    const observation = args.observation as ProviderObservation;
    const outcome = reconcile(subscriber, observation);
    const now = Date.now();
    const providerFields =
      observation.kind === "contact"
        ? { provider: args.provider, providerSubscriberId: observation.providerSubscriberId }
        : {};

    switch (outcome.change) {
      case "none":
        if (observation.kind === "contact" && subscriber.providerSubscriberId !== observation.providerSubscriberId) {
          await ctx.db.patch(subscriber._id, { ...providerFields, updatedAt: now });
        }
        break;
      case "confirm":
        await ctx.db.patch(subscriber._id, {
          ...providerFields,
          status: "subscribed",
          statusChangedAt: now,
          consentConfirmedAt: now,
          providerConfirmationPending: undefined,
          updatedAt: now,
        });
        await ctx.db.insert("subscriberEvents", {
          subscriberId: subscriber.subscriberId,
          type: "consent_confirmed",
          occurredAt: now,
          source: "provider",
          purpose: "newsletter",
          consentTextVersion: subscriber.consentTextVersion,
        });
        break;
      case "unsubscribe":
        await setOptOut(ctx, subscriber, "unsubscribed", outcome.reason, "provider", now, providerFields);
        break;
      case "suppress":
        await setOptOut(ctx, subscriber, "suppressed", outcome.reason, "provider", now, providerFields);
        break;
      case "push-unsubscribe":
        await ctx.db.patch(subscriber._id, { ...providerFields, providerUnsubscribePending: true, updatedAt: now });
        break;
    }

    return { change: outcome.change, subscriberId: subscriber.subscriberId };
  },
});

/** New "manage preferences" token for a pending signup whose email is being re-sent. */
export const rotatePreferenceToken = mutation({
  args: { serverSecret, subscriberId: v.string(), preferenceTokenHash: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    requireTokenHash(args.preferenceTokenHash);
    const subscriber = await ctx.db
      .query("subscribers")
      .withIndex("by_subscriber_id", (q) => q.eq("subscriberId", args.subscriberId))
      .unique();
    if (!subscriber || subscriber.status !== "pending") throw new ConvexError("Not pending.");
    await ctx.db.patch(subscriber._id, { preferenceTokenHash: args.preferenceTokenHash, updatedAt: Date.now() });
  },
});

/** Clears the "push this opt-out to the provider" flag once the provider has it. */
export const recordProviderUnsubscribed = mutation({
  args: { serverSecret, subscriberId: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const subscriber = await ctx.db
      .query("subscribers")
      .withIndex("by_subscriber_id", (q) => q.eq("subscriberId", args.subscriberId))
      .unique();
    if (!subscriber || !subscriber.providerUnsubscribePending) return;
    await ctx.db.patch(subscriber._id, { providerUnsubscribePending: undefined, updatedAt: Date.now() });
  },
});

/** Work the provider still has to be told about, for the reconciliation job. */
export const pendingProviderWork = query({
  args: { serverSecret, limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const limit = Math.min(Math.max(args.limit ?? 50, 1), 100);
    const unsubscribes = await ctx.db
      .query("subscribers")
      .withIndex("by_unsubscribe_pending", (q) => q.eq("providerUnsubscribePending", true))
      .take(limit);
    const confirmations = await ctx.db
      .query("subscribers")
      .withIndex("by_confirmation_pending", (q) => q.eq("providerConfirmationPending", true))
      .take(limit);
    return {
      unsubscribes: unsubscribes.map(({ subscriberId, email }) => ({ subscriberId, email })),
      confirmations: confirmations
        .filter((subscriber) => subscriber.status === "pending")
        .map(({ subscriberId, email, season }) => ({ subscriberId, email, season })),
    };
  },
});

/** What the "manage preferences" page may show: never the full address. */
export const preferencesByToken = query({
  args: { serverSecret, tokenHash: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    requireTokenHash(args.tokenHash);
    const subscriber = await ctx.db
      .query("subscribers")
      .withIndex("by_preference_token", (q) => q.eq("preferenceTokenHash", args.tokenHash))
      .unique();
    if (!subscriber) return null;
    return {
      maskedEmail: maskEmail(subscriber.email),
      season: subscriber.season,
      status: subscriber.status,
    };
  },
});

/**
 * Season change from a "manage preferences" link. The token proves the person
 * received our email, so this is the only unauthenticated way to change a
 * confirmed subscriber's season.
 */
export const updateSeasonByToken = mutation({
  args: { serverSecret, clientKey: v.string(), tokenHash: v.string(), season: seasonValidator },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    requireClientKey(args.clientKey);
    requireTokenHash(args.tokenHash);
    const now = Date.now();
    if (!(await consume(ctx, `prefs:client:${args.clientKey}`, RATE_LIMITS.preferencesPerClient, now))) {
      return { outcome: "rate-limited" as const };
    }
    const subscriber = await byTokenHash(ctx, args.tokenHash);
    if (!subscriber || (subscriber.status !== "subscribed" && subscriber.status !== "pending")) {
      return { outcome: "not-found" as const };
    }
    if (subscriber.season !== args.season) {
      await ctx.db.patch(subscriber._id, { season: args.season, updatedAt: now });
      await ctx.db.insert("subscriberEvents", {
        subscriberId: subscriber.subscriberId,
        type: "season_updated",
        occurredAt: now,
        source: "preferences-page",
        season: args.season,
      });
    }
    return {
      outcome: "updated" as const,
      status: subscriber.status,
      // Only a confirmed subscriber's attributes are synced to the provider.
      sync:
        subscriber.status === "subscribed"
          ? { email: subscriber.email, subscriberId: subscriber.subscriberId, season: args.season }
          : null,
    };
  },
});

/** Opt-out from a "manage preferences" link. Recorded locally first. */
export const unsubscribeByToken = mutation({
  args: { serverSecret, clientKey: v.string(), tokenHash: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    requireClientKey(args.clientKey);
    requireTokenHash(args.tokenHash);
    const now = Date.now();
    if (!(await consume(ctx, `prefs:client:${args.clientKey}`, RATE_LIMITS.preferencesPerClient, now))) {
      return { outcome: "rate-limited" as const };
    }
    const subscriber = await byTokenHash(ctx, args.tokenHash);
    if (!subscriber) return { outcome: "not-found" as const };
    if (subscriber.status === "unsubscribed" || subscriber.status === "suppressed") {
      return { outcome: "unsubscribed" as const, push: null };
    }
    const wasKnownToProvider = subscriber.status === "subscribed";
    await setOptOut(ctx, subscriber, "unsubscribed", "unsubscribed", "preferences-page", now, {
      providerUnsubscribePending: wasKnownToProvider ? true : undefined,
    });
    return {
      outcome: "unsubscribed" as const,
      push: wasKnownToProvider ? { email: subscriber.email, subscriberId: subscriber.subscriberId } : null,
    };
  },
});

/**
 * Future app accounts. The app must have verified that the account holder
 * controls this address before calling. Linking never subscribes anyone and
 * never changes subscription status; an address with no subscriber record is
 * left alone.
 */
export const linkAppAccount = mutation({
  args: {
    serverSecret,
    email: v.string(),
    appAccountId: v.string(),
    emailVerified: v.literal(true),
  },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const email = normalizeEmail(args.email);
    const appAccountId = args.appAccountId.trim();
    if (!appAccountId || appAccountId.length > 128) throw new ConvexError("Invalid account id.");

    const subscriber = await bySubscriberEmail(ctx, email);
    if (!subscriber) return { outcome: "no-subscriber" as const };
    if (subscriber.appAccountId === appAccountId) return { outcome: "already-linked" as const };
    if (subscriber.appAccountId) return { outcome: "conflict" as const };

    const other = await ctx.db
      .query("subscribers")
      .withIndex("by_app_account", (q) => q.eq("appAccountId", appAccountId))
      .first();
    if (other) return { outcome: "conflict" as const };

    const now = Date.now();
    await ctx.db.patch(subscriber._id, { appAccountId, appAccountLinkedAt: now, updatedAt: now });
    await ctx.db.insert("subscriberEvents", {
      subscriberId: subscriber.subscriberId,
      type: "app_account_linked",
      occurredAt: now,
      source: "app",
    });
    return { outcome: "linked" as const, subscriberId: subscriber.subscriberId };
  },
});
