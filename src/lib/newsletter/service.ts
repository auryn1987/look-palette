import type { FunctionReference, FunctionReturnType } from "convex/server";
import { api } from "../../../convex/_generated/api";
import {
  NEWSLETTER_CONSENT,
  type NewsletterSeason,
  type ProviderObservation,
  isNewsletterSeason,
  isSignupSource,
} from "../../../convex/newsletterModel";
import type { NewsletterProvider } from "./provider";
import { hmacHex, isWellFormedToken, randomToken, sha256Hex } from "./security";

/** How the website server reaches Convex. Tests pass convex-test here. */
export interface NewsletterBackend {
  mutation<M extends FunctionReference<"mutation">>(ref: M, args: M["_args"]): Promise<FunctionReturnType<M>>;
  query<Q extends FunctionReference<"query">>(ref: Q, args: Q["_args"]): Promise<FunctionReturnType<Q>>;
}

export interface NewsletterDeps {
  backend: NewsletterBackend;
  provider: NewsletterProvider;
  /** Per-deployment `CONVEX_SERVER_SECRET`, also the key for hashing client IPs. */
  serverSecret: string;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type SignupInput = {
  email: string;
  season: NewsletterSeason;
  source: string;
  consentTextVersion: string;
};

/** Validates a signup body. Errors depend only on the input, never on stored data. */
export function parseSignup(body: unknown): { ok: true; value: SignupInput } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Invalid request." };
  const { email, season, source, consent, consentTextVersion } = body as Record<string, unknown>;

  const normalized = typeof email === "string" ? email.trim().toLowerCase() : "";
  if (!normalized || normalized.length > 254 || !EMAIL_PATTERN.test(normalized)) {
    return { ok: false, error: "Enter a valid email address." };
  }
  if (!isNewsletterSeason(season)) {
    return { ok: false, error: "Choose your season, or “I don’t know my season yet”." };
  }
  if (consent !== true) {
    return { ok: false, error: "Tick the box to confirm you want the newsletter." };
  }
  if (consentTextVersion !== NEWSLETTER_CONSENT.version) {
    return { ok: false, error: "This form has been updated. Please reload the page and try again." };
  }
  if (!isSignupSource(source)) return { ok: false, error: "Invalid request." };

  return { ok: true, value: { email: normalized, season, source, consentTextVersion } };
}

export function clientKey(serverSecret: string, clientIp: string) {
  return hmacHex(serverSecret, `client:${clientIp}`);
}

export type SignupResult = { kind: "accepted" } | { kind: "rate-limited" };

/**
 * Records the signup and, when appropriate, asks the provider for a
 * confirmation email. "accepted" is returned whether the address was new,
 * pending, already subscribed, unsubscribed or suppressed, and whether or not
 * the provider call worked (a failed request is retried by reconciliation).
 */
export async function signUp(deps: NewsletterDeps, input: SignupInput, clientIp: string): Promise<SignupResult> {
  const preferenceToken = randomToken();
  const result = await deps.backend.mutation(api.newsletter.requestSignup, {
    serverSecret: deps.serverSecret,
    clientKey: await clientKey(deps.serverSecret, clientIp),
    email: input.email,
    season: input.season,
    source: input.source,
    consent: true,
    consentTextVersion: input.consentTextVersion,
    preferenceTokenHash: await sha256Hex(preferenceToken),
  });

  if (result.outcome === "rate-limited") return { kind: "rate-limited" };
  if (!result.send) return { kind: "accepted" };

  let delivered = true;
  try {
    await deps.provider.requestConfirmation({ ...result.send, preferenceToken });
  } catch (error) {
    delivered = false;
    logProviderError("Newsletter confirmation request failed:", error);
  }
  await deps.backend.mutation(api.newsletter.recordConfirmationRequest, {
    serverSecret: deps.serverSecret,
    subscriberId: result.send.subscriberId,
    provider: deps.provider.name,
    delivered,
  });
  return { kind: "accepted" };
}

type BlockHint = Extract<ProviderObservation, { kind: "contact" }>["blockReason"];

/**
 * Brings one address in line with the provider. The provider's state is read
 * from its API; a webhook only says which address to look at (and, for a
 * blocked contact, why). Opt-outs the provider hasn't received yet are pushed.
 */
export async function reconcileAddress(deps: NewsletterDeps, email: string, hint?: BlockHint) {
  let observation = await deps.provider.getContact(email);
  if (observation.kind === "contact" && observation.blocked && hint) {
    observation = { ...observation, blockReason: hint };
  }

  const outcome = await deps.backend.mutation(api.newsletter.applyProviderObservation, {
    serverSecret: deps.serverSecret,
    email,
    provider: deps.provider.name,
    observation,
  });

  if (outcome.change === "push-unsubscribe" && outcome.subscriberId) {
    await pushUnsubscribe(deps, { email, subscriberId: outcome.subscriberId });
  }
  return outcome.change;
}

async function pushUnsubscribe(deps: NewsletterDeps, target: { email: string; subscriberId: string }) {
  await deps.provider.unsubscribe(target.email);
  await deps.backend.mutation(api.newsletter.recordProviderUnsubscribed, {
    serverSecret: deps.serverSecret,
    subscriberId: target.subscriberId,
  });
}

export interface WebhookEvent {
  email: string;
  hint?: BlockHint;
}

const brevoHints: Record<string, BlockHint | null> = {
  unsubscribe: "unsubscribed",
  unsubscribed: "unsubscribed",
  hard_bounce: "hard_bounce",
  hardBounce: "hard_bounce",
  spam: "spam_complaint",
  list_addition: undefined,
  listAddition: undefined,
  contact_updated: undefined,
  contactUpdated: undefined,
  contact_deleted: undefined,
  contactDeleted: undefined,
};

/**
 * Extracts the addresses to reconcile from a Brevo marketing webhook (one
 * event or a batch). Other events (opens, clicks, soft bounces) are ignored.
 */
export function parseBrevoWebhook(body: unknown, maxEvents = 50): WebhookEvent[] {
  const items = Array.isArray(body) ? body : [body];
  const events = new Map<string, WebhookEvent>();

  for (const item of items.slice(0, maxEvents)) {
    if (!item || typeof item !== "object") continue;
    const { event, email } = item as Record<string, unknown>;
    if (typeof event !== "string" || !(event in brevoHints)) continue;
    if (typeof email !== "string") continue;
    const normalized = email.trim().toLowerCase();
    if (!EMAIL_PATTERN.test(normalized) || normalized.length > 254) continue;
    const hint = brevoHints[event] ?? undefined;
    // A blocking hint for the same address wins over a non-blocking one.
    const previous = events.get(normalized);
    events.set(normalized, { email: normalized, hint: hint ?? previous?.hint });
  }
  return [...events.values()];
}

export async function handleWebhookEvents(deps: NewsletterDeps, events: WebhookEvent[]) {
  for (const event of events) {
    await reconcileAddress(deps, event.email, event.hint);
  }
}

/**
 * Retries provider work that failed earlier: opt-outs not yet pushed and
 * confirmation emails not yet requested. Intended for a scheduled job.
 */
export async function retryPendingProviderWork(deps: NewsletterDeps) {
  const work = await deps.backend.query(api.newsletter.pendingProviderWork, { serverSecret: deps.serverSecret });
  let failures = 0;

  for (const target of work.unsubscribes) {
    try {
      await pushUnsubscribe(deps, target);
    } catch (error) {
      failures += 1;
      logProviderError("Newsletter unsubscribe retry failed:", error);
    }
  }

  for (const target of work.confirmations) {
    // A fresh token: the earlier one was never delivered.
    const preferenceToken = randomToken();
    try {
      await deps.backend.mutation(api.newsletter.rotatePreferenceToken, {
        serverSecret: deps.serverSecret,
        subscriberId: target.subscriberId,
        preferenceTokenHash: await sha256Hex(preferenceToken),
      });
      await deps.provider.requestConfirmation({ ...target, preferenceToken });
      await deps.backend.mutation(api.newsletter.recordConfirmationRequest, {
        serverSecret: deps.serverSecret,
        subscriberId: target.subscriberId,
        provider: deps.provider.name,
        delivered: true,
      });
    } catch (error) {
      failures += 1;
      logProviderError("Newsletter confirmation retry failed:", error);
    }
  }

  return { unsubscribes: work.unsubscribes.length, confirmations: work.confirmations.length, failures };
}

export type PreferencesAction =
  | { action: "view" }
  | { action: "update-season"; season: NewsletterSeason }
  | { action: "unsubscribe" };

export function parsePreferences(body: unknown): { token: string; request: PreferencesAction } | null {
  if (!body || typeof body !== "object") return null;
  const { token, action, season } = body as Record<string, unknown>;
  if (!isWellFormedToken(token)) return null;
  if (action === "view") return { token, request: { action } };
  if (action === "unsubscribe") return { token, request: { action } };
  if (action === "update-season" && isNewsletterSeason(season)) return { token, request: { action, season } };
  return null;
}

export type PreferencesResult =
  | { kind: "not-found" }
  | { kind: "rate-limited" }
  | { kind: "ok"; maskedEmail?: string; season?: NewsletterSeason; status?: string };

export async function managePreferences(
  deps: NewsletterDeps,
  token: string,
  request: PreferencesAction,
  clientIp: string,
): Promise<PreferencesResult> {
  const tokenHash = await sha256Hex(token);
  const key = await clientKey(deps.serverSecret, clientIp);

  if (request.action === "view") {
    const found = await deps.backend.query(api.newsletter.preferencesByToken, {
      serverSecret: deps.serverSecret,
      tokenHash,
    });
    return found ? { kind: "ok", ...found } : { kind: "not-found" };
  }

  if (request.action === "update-season") {
    const result = await deps.backend.mutation(api.newsletter.updateSeasonByToken, {
      serverSecret: deps.serverSecret,
      clientKey: key,
      tokenHash,
      season: request.season,
    });
    if (result.outcome !== "updated") return { kind: result.outcome };
    if (result.sync) {
      try {
        await deps.provider.updateSeason({ email: result.sync.email, season: result.sync.season });
      } catch (error) {
        // Look Palette's record is the source of truth for the season; the
        // next update or a manual resync corrects the provider copy.
        logProviderError("Newsletter season sync failed:", error);
      }
    }
    return { kind: "ok", season: request.season, status: result.status };
  }

  const result = await deps.backend.mutation(api.newsletter.unsubscribeByToken, {
    serverSecret: deps.serverSecret,
    clientKey: key,
    tokenHash,
  });
  if (result.outcome !== "unsubscribed") return { kind: result.outcome };
  if (result.push) {
    try {
      await pushUnsubscribe(deps, result.push);
    } catch (error) {
      // Recorded locally with providerUnsubscribePending; retried later.
      logProviderError("Newsletter unsubscribe push failed:", error);
    }
  }
  return { kind: "ok", status: "unsubscribed" };
}

function logProviderError(label: string, error: unknown) {
  console.error(label, {
    name: error instanceof Error ? error.name : typeof error,
    status: (error as { status?: number })?.status,
    message: error instanceof Error ? error.message : String(error),
  });
}
