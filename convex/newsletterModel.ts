/**
 * Newsletter subscriber rules, shared by the Convex functions and the website
 * server. Pure: no database, no network. See docs/NEWSLETTER.md.
 *
 * The rule that matters most: an unsubscribe or a suppression is never undone
 * by synchronisation. Only a new signup followed by a new double opt-in
 * confirmation can make an unsubscribed person a subscriber again, and a
 * suppression (hard bounce, spam complaint, provider block) is never lifted
 * automatically at all.
 */

/**
 * `ConvexError` data code for "NEWSLETTER_BACKEND_ENABLED is off"
 * (convex/serverAuth.ts); the website answers 503, as when unconfigured.
 */
export const NEWSLETTER_DISABLED = "newsletter-disabled";

/** The 12 seasons, in the same order as `src/lib/seasons`. */
export const newsletterSeasons = [
  "light-spring",
  "light-summer",
  "cool-summer",
  "soft-summer",
  "soft-autumn",
  "warm-autumn",
  "deep-autumn",
  "deep-winter",
  "cool-winter",
  "clear-winter",
  "clear-spring",
  "warm-spring",
] as const;

export type NewsletterSeason = (typeof newsletterSeasons)[number] | "unknown";

export function isNewsletterSeason(value: unknown): value is NewsletterSeason {
  return (
    value === "unknown" ||
    (typeof value === "string" && (newsletterSeasons as readonly string[]).includes(value))
  );
}

/**
 * - `pending`: signed up, double opt-in not confirmed yet. Not emailable.
 * - `subscribed`: confirmed. The only emailable status.
 * - `unsubscribed`: the person opted out (or the provider removed them).
 *   A new signup and a new confirmation can reverse it.
 * - `suppressed`: hard bounce, spam complaint or provider block. Never
 *   reversed automatically.
 */
export type SubscriberStatus = "pending" | "subscribed" | "unsubscribed" | "suppressed";

export type SuppressionReason =
  | "unsubscribed"
  | "provider_removed"
  | "hard_bounce"
  | "spam_complaint"
  | "provider_blocked";

/** Where a signup came from. Anything else is rejected. */
export const signupSources = ["newsletter-page", "palette-guide"] as const;
export type SignupSource = (typeof signupSources)[number];

export function isSignupSource(value: unknown): value is SignupSource {
  return typeof value === "string" && (signupSources as readonly string[]).includes(value);
}

/**
 * The consent wording shown next to the checkbox. Bump the version whenever
 * the wording changes: the server only accepts the current version, so every
 * consent record names the exact text the person agreed to.
 */
export const NEWSLETTER_CONSENT = {
  purpose: "newsletter",
  version: "2026-12-09.1",
  text:
    "Yes, email me the Look Palette newsletter with colour and style notes for my season. " +
    "I can unsubscribe at any time.",
} as const;

/**
 * Confirmation emails per address. Anyone can type any address into the form,
 * so this bounds how many emails a stranger can trigger to one inbox.
 */
export const CONFIRMATION_RESEND_LIMIT = { max: 3, windowMs: 24 * 60 * 60 * 1000 };

export type SignupDecision =
  /** Create the record and send a confirmation email. */
  | { action: "create" }
  /** Record a fresh consent request and send a (new) confirmation email. */
  | { action: "request-confirmation" }
  /** Do nothing. The caller still answers exactly as for the other cases. */
  | { action: "ignore"; reason: "already-subscribed" | "suppressed" | "resend-limit" };

export interface SubscriberSnapshot {
  status: SubscriberStatus;
  confirmationRequests: number[];
}

/**
 * What a signup does to an existing record. A signup is unauthenticated (anyone
 * can type any address), so it may only ever lead to a confirmation email. It
 * never changes the season or status of a confirmed subscriber.
 */
export function decideSignup(existing: SubscriberSnapshot | null, now: number): SignupDecision {
  if (!existing) return { action: "create" };

  switch (existing.status) {
    case "subscribed":
      return { action: "ignore", reason: "already-subscribed" };
    case "suppressed":
      return { action: "ignore", reason: "suppressed" };
    case "pending":
    case "unsubscribed": {
      const recent = recentRequests(existing.confirmationRequests, now);
      return recent.length >= CONFIRMATION_RESEND_LIMIT.max
        ? { action: "ignore", reason: "resend-limit" }
        : { action: "request-confirmation" };
    }
  }
}

export function recentRequests(requests: number[], now: number) {
  return requests.filter((time) => now - time < CONFIRMATION_RESEND_LIMIT.windowMs);
}

/**
 * The provider's view of one contact, read back from its API (never taken
 * from a webhook body, which could be forged or stale).
 */
export type ProviderObservation =
  | { kind: "not-found" }
  | {
      kind: "contact";
      providerSubscriberId: string;
      /** On the newsletter list and not blocked: the provider will email them. */
      active: boolean;
      /**
       * The nonce from the confirmation email the person clicked (stored by the
       * provider's double opt-in). Proof that this person confirmed this request.
       */
      confirmationNonce?: string;
      /** Blocked for marketing email by the provider (unsubscribe, complaint, bounce). */
      blocked: boolean;
      blockReason?: Exclude<SuppressionReason, "provider_removed">;
    };

export type ReconcileOutcome =
  | { change: "none" }
  | { change: "confirm" }
  | { change: "unsubscribe"; reason: SuppressionReason }
  | { change: "suppress"; reason: SuppressionReason }
  /**
   * Look Palette has an opt-out the provider doesn't know about yet (for
   * example the provider call failed). Push it again; never pull the
   * provider's "active" back.
   */
  | { change: "push-unsubscribe" };

const hardSuppressions: ReadonlySet<SuppressionReason> = new Set([
  "hard_bounce",
  "spam_complaint",
  "provider_blocked",
]);

/**
 * Merges the provider's current state into the local record. Opt-outs flow in
 * both directions; opt-ins flow only from a confirmation of a pending signup.
 */
export function reconcile(
  local: { status: SubscriberStatus; confirmationNonce?: string },
  observed: ProviderObservation,
): ReconcileOutcome {
  if (local.status === "suppressed") {
    // Suppression is final. If the provider shows the contact emailable
    // again (unblocked or re-added by hand), block it again; nothing else
    // about a suppressed record ever changes.
    return observed.kind === "contact" && observed.active ? { change: "push-unsubscribe" } : { change: "none" };
  }

  if (observed.kind === "not-found") {
    // A pending signup that hasn't confirmed has no contact yet.
    return local.status === "subscribed"
      ? { change: "unsubscribe", reason: "provider_removed" }
      : { change: "none" };
  }

  if (observed.blocked) {
    const reason = observed.blockReason ?? "unsubscribed";
    if (hardSuppressions.has(reason)) return { change: "suppress", reason };
    // A pending re-signup still carries the provider's old opt-out until the
    // person confirms; that block must not cancel the new request.
    return local.status === "subscribed"
      ? { change: "unsubscribe", reason }
      : { change: "none" };
  }

  if (observed.active) {
    if (local.status === "pending") {
      // Only our own double opt-in counts: the contact must carry the nonce
      // of the latest confirmation request. A contact made active any other
      // way (imported or added by hand in the provider) is not a confirmation.
      const confirmed =
        Boolean(local.confirmationNonce) && observed.confirmationNonce === local.confirmationNonce;
      return confirmed ? { change: "confirm" } : { change: "none" };
    }
    if (local.status === "unsubscribed") return { change: "push-unsubscribe" };
    return { change: "none" };
  }

  // Known to the provider but not on the newsletter list.
  return local.status === "subscribed"
    ? { change: "unsubscribe", reason: "provider_removed" }
    : { change: "none" };
}

export function maskEmail(email: string) {
  const [local, domain] = email.split("@");
  if (!local || !domain) return "";
  return `${local[0]}${"•".repeat(Math.max(local.length - 1, 1))}@${domain}`;
}
