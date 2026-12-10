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
import { hmacHex, isWellFormedToken, randomToken, redactForLog, sha256Hex } from "./security";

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
  /**
   * Set outside production when the real provider is used: the only
   * addresses this environment may touch (see `resolveNewsletterProvider`).
   */
  testRecipients?: ReadonlySet<string>;
}

function isAllowedRecipient(deps: NewsletterDeps, email: string) {
  return !deps.testRecipients || deps.testRecipients.has(email.trim().toLowerCase());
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

/**
 * The rate-limit key for a client: an HMAC of its IP, never the IP itself.
 * IPv6 addresses are keyed by their /64 prefix, since one connection usually
 * controls a whole /64 and could otherwise rotate past any per-address limit.
 */
export function clientKey(serverSecret: string, clientIp: string) {
  return hmacHex(serverSecret, `client:${rateLimitSubject(clientIp)}`);
}

export function rateLimitSubject(ip: string) {
  const address = ip.trim().toLowerCase();
  if (!address.includes(":")) return address;
  const [head, tail = ""] = address.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = address.includes("::")
    ? [...left, ...Array(Math.max(8 - left.length - right.length, 0)).fill("0"), ...right]
    : left;
  return `${groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, "") || "0")
    .join(":")}::/64`;
}

export type SignupResult =
  | { kind: "accepted"; followUp?: () => Promise<void> }
  | { kind: "rate-limited" }
  /** Staging with the real provider: not an authorised test address. Nothing is written. */
  | { kind: "not-a-test-recipient" };

/**
 * Records the signup. "accepted" is returned whether the address was new,
 * pending, already subscribed, unsubscribed or suppressed. When a
 * confirmation email is due, `followUp` asks the provider for it: the route
 * runs it after responding (`after()`), so neither its latency nor its
 * failure shows in the response. A failed request is retried by the
 * reconciliation job.
 */
export async function signUp(deps: NewsletterDeps, input: SignupInput, clientIp: string): Promise<SignupResult> {
  if (!isAllowedRecipient(deps, input.email)) return { kind: "not-a-test-recipient" };
  const result = await deps.backend.mutation(api.newsletter.requestSignup, {
    serverSecret: deps.serverSecret,
    clientKey: await clientKey(deps.serverSecret, clientIp),
    email: input.email,
    season: input.season,
    source: input.source,
    consent: true,
    consentTextVersion: input.consentTextVersion,
  });

  if (result.outcome === "rate-limited") return { kind: "rate-limited" };
  const send = result.send;
  if (!send) return { kind: "accepted" };
  return {
    kind: "accepted",
    followUp: async () => {
      await requestConfirmation(deps, send);
    },
  };
}

async function requestConfirmation(
  deps: NewsletterDeps,
  send: { subscriberId: string; email: string; season: NewsletterSeason; confirmationNonce: string },
) {
  let delivered = true;
  try {
    await deps.provider.requestConfirmation(send);
  } catch (error) {
    delivered = false;
    logProviderError("Newsletter confirmation request failed:", error);
  }
  await deps.backend.mutation(api.newsletter.recordConfirmationRequest, {
    serverSecret: deps.serverSecret,
    subscriberId: send.subscriberId,
    provider: deps.provider.name,
    delivered,
  });
  return delivered;
}

type BlockHint = Extract<ProviderObservation, { kind: "contact" }>["blockReason"];

/**
 * Brings one address in line with the provider. The provider's state is read
 * from its API; a webhook only says which address to look at (and, for a
 * blocked contact, why). Opt-outs the provider hasn't received yet are pushed,
 * and a new confirmation gets its preferences token and consent marker.
 */
export async function reconcileAddress(deps: NewsletterDeps, email: string, hint?: BlockHint) {
  // On a shared provider account, webhooks also report production contacts;
  // a test environment never looks them up.
  if (!isAllowedRecipient(deps, email)) return "unknown" as const;
  // Unknown addresses cost no provider call (webhooks with a leaked token
  // can't spend the provider's API quota). The ticket's version detects a
  // status change during the read.
  const ticket = await deps.backend.query(api.newsletter.providerReadTicket, {
    serverSecret: deps.serverSecret,
    email,
  });
  if (!ticket) return "unknown" as const;

  let observation = await deps.provider.getContact(email);
  if (observation.kind === "contact" && observation.blocked && hint && !observation.blockReason) {
    observation = { ...observation, blockReason: hint };
  }

  const outcome = await deps.backend.mutation(api.newsletter.applyProviderObservation, {
    serverSecret: deps.serverSecret,
    email,
    provider: deps.provider.name,
    statusVersion: ticket.statusVersion,
    observation,
  });

  const optOut = outcome.change === "push-unsubscribe" || outcome.change === "unsubscribe" || outcome.change === "suppress";
  if (optOut && outcome.subscriberId) {
    try {
      await pushUnsubscribe(deps, { email, subscriberId: outcome.subscriberId });
    } catch (error) {
      // Recorded with providerUnsubscribePending; the scheduled job retries.
      logProviderError("Newsletter opt-out push failed:", error);
    }
  }
  if (outcome.change === "confirm" && outcome.subscriberId) {
    await issueTokenAndSync(deps, outcome.subscriberId);
  }
  return outcome.change;
}

/**
 * New preferences token (hash stored, plaintext only sent to the provider)
 * plus the attributes campaigns rely on. If the provider call fails, the
 * record stays flagged and the reconciliation job issues a fresh token.
 */
async function issueTokenAndSync(deps: NewsletterDeps, subscriberId: string) {
  const preferenceToken = randomToken();
  const preferenceTokenHash = await sha256Hex(preferenceToken);
  const target = await deps.backend.mutation(api.newsletter.issuePreferenceToken, {
    serverSecret: deps.serverSecret,
    subscriberId,
    preferenceTokenHash,
  });
  if (!target) return false;
  try {
    await deps.provider.updateAttributes(target.email, {
      season: target.season,
      subscriberId: target.subscriberId,
      preferenceToken,
      consent: "confirmed",
    });
  } catch (error) {
    logProviderError("Newsletter attribute sync failed:", error);
    return false;
  }
  await deps.backend.mutation(api.newsletter.recordAttributesSynced, {
    serverSecret: deps.serverSecret,
    subscriberId,
    preferenceTokenHash,
  });
  return true;
}

async function pushUnsubscribe(deps: NewsletterDeps, target: { email: string; subscriberId: string }) {
  await deps.provider.unsubscribe(target.email);
  await deps.backend.mutation(api.newsletter.recordProviderUnsubscribed, {
    serverSecret: deps.serverSecret,
    subscriberId: target.subscriberId,
  });
}

async function syncSeason(deps: NewsletterDeps, target: { email: string; subscriberId: string; season: NewsletterSeason }) {
  await deps.provider.updateAttributes(target.email, { season: target.season });
  await deps.backend.mutation(api.newsletter.recordSeasonSynced, {
    serverSecret: deps.serverSecret,
    subscriberId: target.subscriberId,
    season: target.season,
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

/** Reconciles each address; unknown ones are skipped without a provider call. */
export async function handleWebhookEvents(deps: NewsletterDeps, events: WebhookEvent[]) {
  let reconciled = 0;
  for (const event of events) {
    if ((await reconcileAddress(deps, event.email, event.hint)) !== "unknown") reconciled += 1;
  }
  return reconciled;
}

/** How many records the scheduled job re-reads from the provider per run. */
export const SWEEP_SIZE = 25;

/**
 * The scheduled reconciliation job: pushes opt-outs the provider hasn't
 * received, re-sends confirmation emails that failed, issues tokens that
 * didn't reach the provider, and re-reads the least recently checked records
 * so a missed webhook is caught within a few runs.
 */
export async function retryPendingProviderWork(
  deps: NewsletterDeps,
  sweep = SWEEP_SIZE,
  options: { confirmationGraceMs?: number } = {},
) {
  const work = await deps.backend.query(api.newsletter.pendingProviderWork, {
    serverSecret: deps.serverSecret,
    sweep,
    ...(options.confirmationGraceMs === undefined ? {} : { confirmationGraceMs: options.confirmationGraceMs }),
  });
  let failures = 0;
  const attempt = async (label: string, task: () => Promise<boolean | void>) => {
    try {
      if ((await task()) === false) failures += 1;
    } catch (error) {
      failures += 1;
      logProviderError(label, error);
    }
  };

  for (const target of work.unsubscribes) {
    await attempt("Newsletter unsubscribe retry failed:", () => pushUnsubscribe(deps, target));
  }
  for (const target of work.confirmations) {
    await attempt("Newsletter confirmation retry failed:", () => requestConfirmation(deps, target));
  }
  for (const target of work.attributes) {
    await attempt("Newsletter attribute retry failed:", () => issueTokenAndSync(deps, target.subscriberId));
  }
  for (const target of work.seasons) {
    await attempt("Newsletter season retry failed:", () => syncSeason(deps, target));
  }
  for (const target of work.sweep) {
    await attempt("Newsletter sweep failed:", async () => {
      await reconcileAddress(deps, target.email);
    });
  }

  return {
    unsubscribes: work.unsubscribes.length,
    confirmations: work.confirmations.length,
    attributes: work.attributes.length,
    seasons: work.seasons.length,
    swept: work.sweep.length,
    failures,
  };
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
        await syncSeason(deps, result.sync);
      } catch (error) {
        // Recorded with providerSeasonPending before this call; retried later.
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
    message: redactForLog(error instanceof Error ? error.message : String(error)),
  });
}
