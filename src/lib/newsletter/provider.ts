import type { NewsletterSeason, ProviderObservation } from "../../../convex/newsletterModel";
import { maskEmail } from "../../../convex/newsletterModel";
import { type AppEnvironment, getAppEnvironment } from "@/lib/app-environment";

type Env = Record<string, string | undefined>;

/**
 * Everything Look Palette asks of an email provider. There is deliberately no
 * "subscribe", "resubscribe" or "unblock" operation: the only way onto the
 * list is the provider's own double opt-in, and every other write is either
 * an attribute update or an opt-out.
 */
export interface NewsletterProvider {
  readonly name: "brevo" | "mock";
  /**
   * Asks the provider to email a double opt-in confirmation link. The nonce
   * is stored on the contact only when the person confirms.
   */
  requestConfirmation(input: {
    email: string;
    season: NewsletterSeason;
    subscriberId: string;
    confirmationNonce: string;
  }): Promise<void>;
  /** The provider's current state of one contact. */
  getContact(email: string): Promise<ProviderObservation>;
  /**
   * Updates attributes of a confirmed subscriber: the season, and after a
   * confirmation the preferences token and the consent marker that campaign
   * segments require.
   */
  updateAttributes(email: string, attributes: SubscriberAttributes): Promise<void>;
  /** Stops all newsletter email to this address. */
  unsubscribe(email: string): Promise<void>;
}

export class ProviderError extends Error {
  constructor(
    message: string,
    readonly status?: number,
  ) {
    super(message);
    this.name = "ProviderError";
  }
}

/** Provider attribute names. Create them in the provider before going live. */
export const providerAttributes = {
  season: "SEASON",
  subscriberId: "LP_ID",
  preferenceToken: "LP_PREF_TOKEN",
  confirmationNonce: "LP_DOI_NONCE",
  /** "confirmed" once Look Palette has verified the double opt-in. */
  consent: "LP_CONSENT",
} as const;

export interface SubscriberAttributes {
  season?: NewsletterSeason;
  subscriberId?: string;
  preferenceToken?: string;
  consent?: "confirmed";
}

function toProviderAttributes(attributes: SubscriberAttributes) {
  const out: Record<string, string> = {};
  if (attributes.season) out[providerAttributes.season] = attributes.season;
  if (attributes.subscriberId) out[providerAttributes.subscriberId] = attributes.subscriberId;
  if (attributes.preferenceToken) out[providerAttributes.preferenceToken] = attributes.preferenceToken;
  if (attributes.consent) out[providerAttributes.consent] = attributes.consent;
  return out;
}

export interface BrevoConfig {
  apiKey: string;
  listId: number;
  doiTemplateId: number;
  redirectionUrl: string;
  fetch?: typeof fetch;
  baseUrl?: string;
}

/**
 * Brevo API v3. The request bodies are typed so that no call can carry
 * `emailBlacklisted: false` or add list memberships outside double opt-in.
 */
export function createBrevoProvider(config: BrevoConfig): NewsletterProvider {
  const request = config.fetch ?? fetch;
  const baseUrl = config.baseUrl ?? "https://api.brevo.com/v3";

  async function call(method: "GET" | "POST" | "PUT", path: string, body?: unknown) {
    const response = await request(`${baseUrl}${path}`, {
      method,
      headers: {
        "api-key": config.apiKey,
        accept: "application/json",
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(8000),
    });
    return response;
  }

  const contactPath = (email: string) => `/contacts/${encodeURIComponent(email)}?identifierType=email_id`;

  type ContactUpdate = { attributes: Record<string, string> } | { emailBlacklisted: true };

  async function updateContact(email: string, body: ContactUpdate) {
    const response = await call("PUT", contactPath(email), body);
    if (!response.ok) throw new ProviderError("Brevo contact update failed.", response.status);
  }

  return {
    name: "brevo",
    async requestConfirmation({ email, season, subscriberId, confirmationNonce }) {
      const response = await call("POST", "/contacts/doubleOptinConfirmation", {
        email,
        includeListIds: [config.listId],
        templateId: config.doiTemplateId,
        redirectionUrl: config.redirectionUrl,
        attributes: {
          [providerAttributes.season]: season,
          [providerAttributes.subscriberId]: subscriberId,
          [providerAttributes.confirmationNonce]: confirmationNonce,
        },
      });
      if (!response.ok) throw new ProviderError("Brevo double opt-in request failed.", response.status);
    },
    async getContact(email) {
      const response = await call("GET", contactPath(email));
      if (response.status === 404) return { kind: "not-found" };
      if (!response.ok) throw new ProviderError("Brevo contact lookup failed.", response.status);
      const contact = (await response.json()) as {
        id?: number | string;
        emailBlacklisted?: boolean;
        listIds?: number[];
        listUnsubscribed?: number[];
        attributes?: Record<string, unknown>;
      };
      if (contact.id === undefined) throw new ProviderError("Brevo contact lookup returned no id.");
      const blocked = contact.emailBlacklisted === true;
      // Unsubscribed from our list only (not blocklisted) is still an opt-out.
      const unsubscribedFromList = (contact.listUnsubscribed ?? []).includes(config.listId);
      const nonce = contact.attributes?.[providerAttributes.confirmationNonce];
      return {
        kind: "contact",
        providerSubscriberId: String(contact.id),
        blocked: blocked || unsubscribedFromList,
        ...(unsubscribedFromList && !blocked ? { blockReason: "unsubscribed" as const } : {}),
        active: !blocked && !unsubscribedFromList && (contact.listIds ?? []).includes(config.listId),
        ...(typeof nonce === "string" && nonce ? { confirmationNonce: nonce } : {}),
      };
    },
    async updateAttributes(email, attributes) {
      const body = toProviderAttributes(attributes);
      if (Object.keys(body).length === 0) return;
      await updateContact(email, { attributes: body });
    },
    async unsubscribe(email) {
      await updateContact(email, { emailBlacklisted: true });
    },
  };
}

interface MockContact {
  id: string;
  season: NewsletterSeason;
  /** On the list (true after confirming, or after a manual addition). */
  listed: boolean;
  blocked: boolean;
  /** Nonce of the latest confirmation email sent; stored on confirm. */
  sentNonce?: string;
  confirmationNonce?: string;
  attributes: SubscriberAttributes;
}

/**
 * Never sends email and never makes a network request. Keeps contacts in
 * memory (per server instance) so the flow can be exercised end to end:
 * `confirm(email)` stands in for someone clicking the confirmation link.
 */
export function createMockProvider() {
  const contacts = new Map<string, MockContact>();
  let nextId = 1;
  let failing = false;
  const fail = () => {
    if (failing) throw new ProviderError("Mock provider failure.", 503);
  };

  const provider: NewsletterProvider & {
    contacts: Map<string, MockContact>;
    confirm(email: string): void;
    block(email: string): void;
    addManually(email: string): void;
    setFailing(value: boolean): void;
  } = {
    name: "mock",
    contacts,
    async requestConfirmation({ email, season, confirmationNonce }) {
      fail();
      const existing = contacts.get(email);
      contacts.set(email, {
        id: existing?.id ?? String(nextId++),
        season: existing?.listed ? existing.season : season,
        listed: existing?.listed ?? false,
        blocked: existing?.blocked ?? false,
        sentNonce: confirmationNonce,
        confirmationNonce: existing?.confirmationNonce,
        attributes: existing?.attributes ?? {},
      });
      console.info("[newsletter:mock] confirmation email not sent (mock provider):", maskEmail(email));
    },
    async getContact(email) {
      fail();
      const contact = contacts.get(email);
      if (!contact || (!contact.listed && !contact.blocked && !contact.confirmationNonce)) return { kind: "not-found" };
      return {
        kind: "contact",
        providerSubscriberId: contact.id,
        blocked: contact.blocked,
        active: contact.listed && !contact.blocked,
        ...(contact.confirmationNonce ? { confirmationNonce: contact.confirmationNonce } : {}),
      };
    },
    async updateAttributes(email, attributes) {
      fail();
      const contact = contacts.get(email);
      if (!contact) return;
      contact.attributes = { ...contact.attributes, ...attributes };
      if (attributes.season) contact.season = attributes.season;
    },
    async unsubscribe(email) {
      fail();
      const contact = contacts.get(email);
      if (contact) contact.blocked = true;
    },
    confirm(email) {
      // Clicking the link: like Brevo's double opt-in, this lifts an earlier
      // opt-out (to be verified against Brevo on staging).
      const contact = contacts.get(email);
      if (!contact?.sentNonce) return;
      contact.listed = true;
      contact.blocked = false;
      contact.confirmationNonce = contact.sentNonce;
    },
    block(email) {
      const contact = contacts.get(email);
      if (contact) contact.blocked = true;
    },
    addManually(email) {
      const existing = contacts.get(email);
      contacts.set(email, {
        id: existing?.id ?? String(nextId++),
        season: existing?.season ?? "unknown",
        listed: true,
        blocked: false,
        sentNonce: existing?.sentNonce,
        confirmationNonce: existing?.confirmationNonce,
        attributes: existing?.attributes ?? {},
      });
    },
    setFailing(value) {
      failing = value;
    },
  };
  return provider;
}

let sharedMock: ReturnType<typeof createMockProvider> | undefined;

export interface ProviderResolution {
  provider: NewsletterProvider | null;
  environment: AppEnvironment;
  /** Why no provider was resolved. Never contains a credential. */
  reason?: string;
}

function positiveInteger(value: string | undefined) {
  const parsed = Number(value);
  return Number.isInteger(parsed) && parsed > 0 ? parsed : null;
}

/**
 * Picks the provider for this environment, mirroring the Convex isolation in
 * `src/lib/convex-server.ts`:
 *
 * - production: Brevo only, from `BREVO_API_KEY`. The mock is refused.
 * - preview and development: the mock by default. Brevo only when
 *   `NEWSLETTER_PROVIDER=brevo`, and then only from `BREVO_STAGING_API_KEY`
 *   (a separate Brevo account or key). `BREVO_API_KEY` is never read outside
 *   production, and a staging key equal to it is refused.
 */
export function resolveNewsletterProvider(env: Env = process.env): ProviderResolution {
  const environment = getAppEnvironment(env);
  const choice = (env.NEWSLETTER_PROVIDER ?? (environment === "production" ? "brevo" : "mock")).trim();

  if (choice === "mock") {
    if (environment === "production") {
      return { provider: null, environment, reason: "The mock provider is not allowed in production." };
    }
    sharedMock ??= createMockProvider();
    return { provider: sharedMock, environment };
  }

  if (choice !== "brevo") {
    return { provider: null, environment, reason: "NEWSLETTER_PROVIDER must be brevo or mock." };
  }

  const apiKey = (environment === "production" ? env.BREVO_API_KEY : env.BREVO_STAGING_API_KEY)?.trim();
  if (!apiKey) {
    return {
      provider: null,
      environment,
      reason: environment === "production" ? "BREVO_API_KEY is not set." : "BREVO_STAGING_API_KEY is not set.",
    };
  }
  if (environment !== "production" && env.BREVO_API_KEY && apiKey === env.BREVO_API_KEY.trim()) {
    return { provider: null, environment, reason: `Refusing the production Brevo key in ${environment}.` };
  }

  const listId = positiveInteger(env.BREVO_NEWSLETTER_LIST_ID);
  const doiTemplateId = positiveInteger(env.BREVO_DOI_TEMPLATE_ID);
  const redirectionUrl = env.NEWSLETTER_CONFIRMED_URL?.trim();
  if (!listId || !doiTemplateId || !redirectionUrl?.startsWith("https://")) {
    return {
      provider: null,
      environment,
      reason: "BREVO_NEWSLETTER_LIST_ID, BREVO_DOI_TEMPLATE_ID and NEWSLETTER_CONFIRMED_URL (https) are required.",
    };
  }

  return { provider: createBrevoProvider({ apiKey, listId, doiTemplateId, redirectionUrl }), environment };
}

/** For tests: forget the shared mock. */
export function resetSharedMockProvider() {
  sharedMock = undefined;
}
