import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";
import { newsletterSeasons } from "./newsletterModel";
import { shopColourwayFields, shopDecisionValidator } from "./shopValidators";

export const seasonValidator = v.union(
  ...newsletterSeasons.map((season) => v.literal(season)),
  v.literal("unknown"),
);

export const subscriberStatusValidator = v.union(
  v.literal("pending"),
  v.literal("subscribed"),
  v.literal("unsubscribed"),
  v.literal("suppressed"),
);

export const suppressionReasonValidator = v.union(
  v.literal("unsubscribed"),
  v.literal("provider_removed"),
  v.literal("hard_bounce"),
  v.literal("spam_complaint"),
  v.literal("provider_blocked"),
);

export default defineSchema({
  // Shopping-update early-access list. Separate from the newsletter: its
  // records were collected for a different purpose and are never copied into
  // `subscribers`.
  waitlist: defineTable({
    email: v.string(),
    source: v.string(),
    utmSource: v.optional(v.string()),
    utmMedium: v.optional(v.string()),
    utmCampaign: v.optional(v.string()),
    utmContent: v.optional(v.string()),
  }).index("by_email", ["email"]),
  contactMessages: defineTable({
    firstName: v.string(),
    lastName: v.string(),
    email: v.string(),
    message: v.string(),
  }).index("by_email", ["email"]),

  // Newsletter subscribers: Look Palette's own record of each person, keyed by
  // a stable internal id. The email provider's id is stored, never relied on.
  subscribers: defineTable({
    /** Stable internal identifier, `sub_` + UUID. Never changes. */
    subscriberId: v.string(),
    /** Lower-cased and trimmed. Unique (enforced by the by_email lookup). */
    email: v.string(),
    season: seasonValidator,
    status: subscriberStatusValidator,
    statusChangedAt: v.number(),
    /**
     * Incremented on every status change. A provider read carries the version
     * it started from and is discarded if the status changed meanwhile.
     */
    statusVersion: v.optional(v.number()),
    suppressionReason: v.optional(suppressionReasonValidator),

    // The most recent consent request (checkbox ticked on our form) and its
    // confirmation (double opt-in). The full history is in subscriberEvents.
    consentPurpose: v.literal("newsletter"),
    consentTextVersion: v.string(),
    consentSource: v.string(),
    consentRequestedAt: v.number(),
    consentConfirmedAt: v.optional(v.number()),
    /** When confirmation emails were requested, for the per-address limit. */
    confirmationRequests: v.array(v.number()),
    /**
     * Random value sent with the double opt-in request (provider attribute
     * LP_DOI_NONCE). The provider stores it only when the person clicks the
     * confirmation link, so seeing it on the contact is the confirmation
     * evidence. New for each consent episode; reused for re-sends.
     */
    confirmationNonce: v.optional(v.string()),

    provider: v.optional(v.string()),
    providerSubscriberId: v.optional(v.string()),
    /** A local opt-out the provider has not acknowledged yet. */
    providerUnsubscribePending: v.optional(v.boolean()),
    /** A confirmation email that failed to send and should be retried. */
    providerConfirmationPending: v.optional(v.boolean()),
    /** Consecutive failed confirmation requests; retries stop at the cap. */
    providerConfirmationFailures: v.optional(v.number()),
    /** Retries gave up (kept for review; a new signup starts again). */
    providerConfirmationFailed: v.optional(v.boolean()),
    /** Confirmed, but the token/consent attributes haven't reached the provider. */
    providerAttributesPending: v.optional(v.boolean()),
    /** A season change from the preferences page the provider hasn't received yet. */
    providerSeasonPending: v.optional(v.boolean()),
    /** When the provider's state was last read (sweeps check the oldest first). */
    providerCheckedAt: v.optional(v.number()),

    /**
     * SHA-256 of the token in "manage preferences" links. Issued only after
     * confirmation, replaced at every new confirmation.
     */
    preferenceTokenHash: v.optional(v.string()),

    /** A future Look Palette app account, linked only after verifying the email. */
    appAccountId: v.optional(v.string()),
    appAccountLinkedAt: v.optional(v.number()),

    updatedAt: v.number(),
  })
    .index("by_email", ["email"])
    .index("by_subscriber_id", ["subscriberId"])
    .index("by_preference_token", ["preferenceTokenHash"])
    .index("by_app_account", ["appAccountId"])
    .index("by_unsubscribe_pending", ["providerUnsubscribePending"])
    .index("by_confirmation_pending", ["providerConfirmationPending"])
    .index("by_attributes_pending", ["providerAttributesPending"])
    .index("by_season_pending", ["providerSeasonPending"])
    .index("by_provider_checked", ["providerCheckedAt"]),

  // Append-only history: consent, confirmation, opt-out, suppression and
  // preference changes. Never updated or deleted by the application.
  subscriberEvents: defineTable({
    subscriberId: v.string(),
    type: v.union(
      v.literal("consent_requested"),
      v.literal("consent_confirmed"),
      v.literal("unsubscribed"),
      v.literal("suppressed"),
      v.literal("season_updated"),
      v.literal("app_account_linked"),
    ),
    occurredAt: v.number(),
    /** Our form source, "preferences-page", "provider" or "app". */
    source: v.string(),
    purpose: v.optional(v.literal("newsletter")),
    consentTextVersion: v.optional(v.string()),
    season: v.optional(seasonValidator),
    reason: v.optional(suppressionReasonValidator),
    /** For consent_confirmed: what proved it ("doi-nonce"). */
    evidence: v.optional(v.string()),
  }).index("by_subscriber", ["subscriberId", "occurredAt"]),

  // Fixed-window counters for rate limiting, shared by every server instance.
  // Keys hold keyed hashes, never raw IP addresses. Rows are deleted by an
  // hourly cron once their window has ended (convex/crons.ts).
  rateLimits: defineTable({
    key: v.string(),
    windowStart: v.number(),
    count: v.number(),
  })
    .index("by_key", ["key"])
    .index("by_window_start", ["windowStart"]),

  // Curated shop catalogue (T15.4, convex/shop.ts). Owned data only: ids,
  // our category and people's decisions, never provider titles, images,
  // colours or offers. Separate from the form and newsletter tables.
  shopColourways: defineTable(shopColourwayFields)
    .index("by_variant", ["variantId"])
    .index("by_status_category", ["status", "category"]),
  /** The current decision per colourway (at most one). */
  shopDecisions: defineTable(shopDecisionValidator).index("by_variant", ["variantId"]),
  /** Append-only history of decisions, clears and retirements. */
  shopCurationEvents: defineTable({
    type: v.union(v.literal("decided"), v.literal("cleared"), v.literal("retired")),
    variantId: v.string(),
    by: v.string(),
    at: v.string(),
    decision: v.optional(shopDecisionValidator),
  }).index("by_variant", ["variantId"]),

  // Shopping provider usage counters (T15.4 step D, convex/providerUsage.ts):
  // requests per UTC day, search credits per UTC month, a per-second window
  // and a Retry-After pause. Provider and period only, nothing about visitors.
  providerUsage: defineTable({
    key: v.string(),
    count: v.number(),
    windowStart: v.optional(v.number()),
    until: v.optional(v.number()),
  }).index("by_key", ["key"]),
});
