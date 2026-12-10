import { ConvexError, v } from "convex/values";
import type { Doc } from "./_generated/dataModel";
import { type MutationCtx, type QueryCtx, internalMutation, mutation, query } from "./_generated/server";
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

/** Rate-limit rows older than this are deleted (longest window above, plus margin). */
export const RATE_LIMIT_RETENTION_MS = 2 * 60 * 60 * 1000;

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

async function byEmail(ctx: QueryCtx, email: string) {
  return ctx.db
    .query("subscribers")
    .withIndex("by_email", (q) => q.eq("email", email))
    .unique();
}

async function bySubscriberId(ctx: QueryCtx, subscriberId: string) {
  return ctx.db
    .query("subscribers")
    .withIndex("by_subscriber_id", (q) => q.eq("subscriberId", subscriberId))
    .unique();
}

async function byTokenHash(ctx: QueryCtx, tokenHash: string) {
  return ctx.db
    .query("subscribers")
    .withIndex("by_preference_token", (q) => q.eq("preferenceTokenHash", tokenHash))
    .unique();
}

function nextVersion(subscriber: Doc<"subscribers">) {
  return (subscriber.statusVersion ?? 0) + 1;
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
    statusVersion: nextVersion(subscriber),
    suppressionReason: reason,
    providerConfirmationPending: undefined,
    providerAttributesPending: undefined,
    providerSeasonPending: undefined,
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
  },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    requireClientKey(args.clientKey);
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

    const existing = await byEmail(ctx, email);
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
    let confirmationNonce: string;
    if (!existing) {
      subscriberId = `sub_${crypto.randomUUID()}`;
      confirmationNonce = crypto.randomUUID();
      await ctx.db.insert("subscribers", {
        subscriberId,
        email,
        season: args.season,
        status: "pending",
        statusChangedAt: now,
        statusVersion: 1,
        ...consent,
        confirmationRequests: [now],
        confirmationNonce,
        providerConfirmationPending: true,
        updatedAt: now,
      });
    } else {
      // Pending: a re-send, with the same nonce, so whichever confirmation
      // email the person clicks counts. Unsubscribed: a new consent episode,
      // with a new nonce, and the old preferences link stops working. Either
      // way the person is not emailable until they confirm.
      subscriberId = existing.subscriberId;
      confirmationNonce =
        existing.status === "pending" && existing.confirmationNonce
          ? existing.confirmationNonce
          : crypto.randomUUID();
      await ctx.db.patch(existing._id, {
        season: args.season,
        status: "pending",
        statusChangedAt: now,
        statusVersion: nextVersion(existing),
        suppressionReason: undefined,
        ...consent,
        confirmationRequests: [...recentRequests(existing.confirmationRequests, now), now],
        confirmationNonce,
        preferenceTokenHash: existing.status === "pending" ? existing.preferenceTokenHash : undefined,
        providerConfirmationPending: true,
        providerUnsubscribePending: undefined,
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
      send: { subscriberId, email, season: args.season, confirmationNonce },
    };
  },
});

/** Confirmation requests are retried this many times before giving up. */
export const MAX_CONFIRMATION_FAILURES = 5;

/**
 * Records whether the provider accepted the confirmation-email request. The
 * pending flag is set when the signup is recorded, before the provider is
 * called, so a request lost entirely (the Worker stopped before `after()`
 * ran) is retried too.
 */
export const recordConfirmationRequest = mutation({
  args: {
    serverSecret,
    subscriberId: v.string(),
    provider: v.string(),
    delivered: v.boolean(),
  },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const subscriber = await bySubscriberId(ctx, args.subscriberId);
    if (!subscriber || subscriber.status !== "pending") return;
    if (args.delivered) {
      await ctx.db.patch(subscriber._id, {
        provider: args.provider,
        providerConfirmationPending: undefined,
        providerConfirmationFailures: undefined,
        providerConfirmationFailed: undefined,
        updatedAt: Date.now(),
      });
      return;
    }
    const failures = (subscriber.providerConfirmationFailures ?? 0) + 1;
    const giveUp = failures >= MAX_CONFIRMATION_FAILURES;
    await ctx.db.patch(subscriber._id, {
      provider: args.provider,
      providerConfirmationPending: giveUp ? undefined : true,
      providerConfirmationFailures: failures,
      providerConfirmationFailed: giveUp ? true : undefined,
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
    confirmationNonce: v.optional(v.string()),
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
 * Taken before reading the provider: null for addresses Look Palette doesn't
 * know (nothing to reconcile, so no provider call), otherwise the status
 * version the read will be checked against.
 */
export const providerReadTicket = query({
  args: { serverSecret, email: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const subscriber = await byEmail(ctx, normalizeEmail(args.email));
    return subscriber ? { statusVersion: subscriber.statusVersion ?? 0 } : null;
  },
});

/**
 * Applies the provider's state of one contact, as read from the provider API
 * after taking a `providerReadTicket`. Addresses we don't know are ignored:
 * the provider never creates Look Palette subscribers.
 */
export const applyProviderObservation = mutation({
  args: {
    serverSecret,
    email: v.string(),
    provider: v.string(),
    statusVersion: v.number(),
    observation: observationValidator,
  },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const email = normalizeEmail(args.email);
    const subscriber = await byEmail(ctx, email);
    if (!subscriber) return { change: "unknown" as const };

    const now = Date.now();
    // The status changed while the provider was being read (for example two
    // webhooks processed concurrently, or a signup or opt-out in between).
    // The read may describe an older state; applying it could undo a newer
    // confirmation or opt-out, so it is skipped. The next webhook or sweep
    // reads again.
    if ((subscriber.statusVersion ?? 0) !== args.statusVersion) {
      return { change: "stale" as const, subscriberId: subscriber.subscriberId };
    }

    const observation = args.observation as ProviderObservation;
    const outcome = reconcile(subscriber, observation);
    const providerFields = {
      providerCheckedAt: now,
      ...(observation.kind === "contact"
        ? { provider: args.provider, providerSubscriberId: observation.providerSubscriberId }
        : {}),
    };

    switch (outcome.change) {
      case "none":
        await ctx.db.patch(subscriber._id, providerFields);
        break;
      case "confirm":
        await ctx.db.patch(subscriber._id, {
          ...providerFields,
          status: "subscribed",
          statusChangedAt: now,
          statusVersion: nextVersion(subscriber),
          consentConfirmedAt: now,
          providerConfirmationPending: undefined,
          // The preferences token and consent attributes are issued next.
          providerAttributesPending: true,
          updatedAt: now,
        });
        await ctx.db.insert("subscriberEvents", {
          subscriberId: subscriber.subscriberId,
          type: "consent_confirmed",
          occurredAt: now,
          source: "provider",
          purpose: "newsletter",
          consentTextVersion: subscriber.consentTextVersion,
          evidence: "doi-nonce",
        });
        break;
      // An opt-out seen at the provider is also pushed back, so the consent
      // marker campaigns require is withdrawn there (durably: retried until
      // the provider accepts).
      case "unsubscribe":
        await setOptOut(ctx, subscriber, "unsubscribed", outcome.reason, "provider", now, {
          ...providerFields,
          providerUnsubscribePending: true,
        });
        break;
      case "suppress":
        await setOptOut(ctx, subscriber, "suppressed", outcome.reason, "provider", now, {
          ...providerFields,
          providerUnsubscribePending: true,
        });
        break;
      case "push-unsubscribe":
        await ctx.db.patch(subscriber._id, { ...providerFields, providerUnsubscribePending: true, updatedAt: now });
        break;
    }

    return { change: outcome.change, subscriberId: subscriber.subscriberId };
  },
});

/**
 * Sets a new "manage preferences" token (only its hash is stored) for a
 * confirmed subscriber, and returns what the provider needs to receive.
 */
export const issuePreferenceToken = mutation({
  args: { serverSecret, subscriberId: v.string(), preferenceTokenHash: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    requireTokenHash(args.preferenceTokenHash);
    const subscriber = await bySubscriberId(ctx, args.subscriberId);
    if (!subscriber || subscriber.status !== "subscribed") return null;
    await ctx.db.patch(subscriber._id, {
      preferenceTokenHash: args.preferenceTokenHash,
      providerAttributesPending: true,
      updatedAt: Date.now(),
    });
    return { email: subscriber.email, season: subscriber.season, subscriberId: subscriber.subscriberId };
  },
});

/** The provider has the token and consent attributes. */
export const recordAttributesSynced = mutation({
  args: { serverSecret, subscriberId: v.string(), preferenceTokenHash: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const subscriber = await bySubscriberId(ctx, args.subscriberId);
    // Only if no newer token was issued meanwhile.
    if (!subscriber || subscriber.preferenceTokenHash !== args.preferenceTokenHash) return;
    await ctx.db.patch(subscriber._id, { providerAttributesPending: undefined, updatedAt: Date.now() });
  },
});

/** Clears the "push this opt-out to the provider" flag once the provider has it. */
export const recordProviderUnsubscribed = mutation({
  args: { serverSecret, subscriberId: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const subscriber = await bySubscriberId(ctx, args.subscriberId);
    if (!subscriber || !subscriber.providerUnsubscribePending) return;
    await ctx.db.patch(subscriber._id, { providerUnsubscribePending: undefined, updatedAt: Date.now() });
  },
});

/** The provider has this season; cleared only if it is still the current one. */
export const recordSeasonSynced = mutation({
  args: { serverSecret, subscriberId: v.string(), season: seasonValidator },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const subscriber = await bySubscriberId(ctx, args.subscriberId);
    if (!subscriber || !subscriber.providerSeasonPending || subscriber.season !== args.season) return;
    await ctx.db.patch(subscriber._id, { providerSeasonPending: undefined, updatedAt: Date.now() });
  },
});

/**
 * A confirmation requested this recently is not retried yet: its deferred
 * provider call may still be running, and a retry would send a second email.
 */
export const CONFIRMATION_RETRY_GRACE_MS = 2 * 60 * 1000;

/** Work for the scheduled reconciliation job (docs/NEWSLETTER.md, "Reconciliation"). */
export const pendingProviderWork = query({
  args: {
    serverSecret,
    limit: v.optional(v.number()),
    sweep: v.optional(v.number()),
    /** Defaults to CONFIRMATION_RETRY_GRACE_MS. */
    confirmationGraceMs: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    const limit = Math.min(Math.max(args.limit ?? 50, 1), 100);
    const sweepSize = Math.min(Math.max(args.sweep ?? 0, 0), 100);
    const graceMs = Math.max(args.confirmationGraceMs ?? CONFIRMATION_RETRY_GRACE_MS, 0);
    const requestedBefore = Date.now() - graceMs;
    const flags = {
      by_unsubscribe_pending: "providerUnsubscribePending",
      by_confirmation_pending: "providerConfirmationPending",
      by_attributes_pending: "providerAttributesPending",
      by_season_pending: "providerSeasonPending",
    } as const;
    const flagged = (index: keyof typeof flags) =>
      ctx.db
        .query("subscribers")
        .withIndex(index, (q) => q.eq(flags[index], true))
        .take(limit);

    const [unsubscribes, confirmations, attributes, seasons] = await Promise.all([
      flagged("by_unsubscribe_pending"),
      flagged("by_confirmation_pending"),
      flagged("by_attributes_pending"),
      flagged("by_season_pending"),
    ]);

    // The records the provider was checked for longest ago (never-checked
    // first). Suppressed records are included: their status never changes,
    // but a contact re-activated in the provider must be blocked again.
    const sweep =
      sweepSize === 0
        ? []
        : await ctx.db.query("subscribers").withIndex("by_provider_checked").order("asc").take(sweepSize);

    return {
      unsubscribes: unsubscribes.map(({ subscriberId, email }) => ({ subscriberId, email })),
      confirmations: confirmations
        .filter(
          (subscriber) =>
            subscriber.status === "pending" &&
            subscriber.confirmationNonce &&
            Math.max(0, ...subscriber.confirmationRequests) <= requestedBefore,
        )
        .map(({ subscriberId, email, season, confirmationNonce }) => ({
          subscriberId,
          email,
          season,
          confirmationNonce: confirmationNonce!,
        })),
      attributes: attributes
        .filter((subscriber) => subscriber.status === "subscribed")
        .map(({ subscriberId }) => ({ subscriberId })),
      seasons: seasons
        .filter((subscriber) => subscriber.status === "subscribed")
        .map(({ subscriberId, email, season }) => ({ subscriberId, email, season })),
      sweep: sweep.map(({ email }) => ({ email })),
    };
  },
});

/** What the "manage preferences" page may show: never the full address. */
export const preferencesByToken = query({
  args: { serverSecret, tokenHash: v.string() },
  handler: async (ctx, args) => {
    requireServer(args.serverSecret);
    requireTokenHash(args.tokenHash);
    const subscriber = await byTokenHash(ctx, args.tokenHash);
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
 * received a newsletter email, so this is the only unauthenticated way to
 * change a confirmed subscriber's season.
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
    if (!subscriber || subscriber.status !== "subscribed") return { outcome: "not-found" as const };
    if (subscriber.season !== args.season) {
      await ctx.db.patch(subscriber._id, { season: args.season, providerSeasonPending: true, updatedAt: now });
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
      sync: { email: subscriber.email, subscriberId: subscriber.subscriberId, season: args.season },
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
    await setOptOut(ctx, subscriber, "unsubscribed", "unsubscribed", "preferences-page", now, {
      providerUnsubscribePending: true,
    });
    return {
      outcome: "unsubscribed" as const,
      push: { email: subscriber.email, subscriberId: subscriber.subscriberId },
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

    const subscriber = await byEmail(ctx, email);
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

/** Deletes rate-limit rows whose window ended long ago (hourly, convex/crons.ts). */
export const purgeExpiredRateLimits = internalMutation({
  args: {},
  handler: async (ctx) => {
    const cutoff = Date.now() - RATE_LIMIT_RETENTION_MS;
    const expired = await ctx.db
      .query("rateLimits")
      .withIndex("by_window_start", (q) => q.lt("windowStart", cutoff))
      .take(500);
    for (const row of expired) await ctx.db.delete(row._id);
    return expired.length;
  },
});
