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
  /** Asks the provider to email a double opt-in confirmation link. */
  requestConfirmation(input: {
    email: string;
    season: NewsletterSeason;
    subscriberId: string;
    preferenceToken: string;
  }): Promise<void>;
  /** The provider's current state of one contact. */
  getContact(email: string): Promise<ProviderObservation>;
  /** Updates the season attribute of a confirmed subscriber. */
  updateSeason(input: { email: string; season: NewsletterSeason }): Promise<void>;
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
} as const;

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

  type ContactUpdate =
    | { attributes: { [providerAttributes.season]: NewsletterSeason } }
    | { emailBlacklisted: true };

  async function updateContact(email: string, body: ContactUpdate) {
    const response = await call("PUT", contactPath(email), body);
    if (!response.ok) throw new ProviderError("Brevo contact update failed.", response.status);
  }

  return {
    name: "brevo",
    async requestConfirmation({ email, season, subscriberId, preferenceToken }) {
      const response = await call("POST", "/contacts/doubleOptinConfirmation", {
        email,
        includeListIds: [config.listId],
        templateId: config.doiTemplateId,
        redirectionUrl: config.redirectionUrl,
        attributes: {
          [providerAttributes.season]: season,
          [providerAttributes.subscriberId]: subscriberId,
          [providerAttributes.preferenceToken]: preferenceToken,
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
      };
      if (contact.id === undefined) throw new ProviderError("Brevo contact lookup returned no id.");
      const blocked = contact.emailBlacklisted === true;
      return {
        kind: "contact",
        providerSubscriberId: String(contact.id),
        blocked,
        active: !blocked && (contact.listIds ?? []).includes(config.listId),
      };
    },
    async updateSeason({ email, season }) {
      await updateContact(email, { attributes: { [providerAttributes.season]: season } });
    },
    async unsubscribe(email) {
      await updateContact(email, { emailBlacklisted: true });
    },
  };
}

interface MockContact {
  id: string;
  season: NewsletterSeason;
  confirmed: boolean;
  blocked: boolean;
  preferenceToken: string;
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

  const provider: NewsletterProvider & {
    contacts: Map<string, MockContact>;
    confirm(email: string): void;
    block(email: string): void;
    setFailing(value: boolean): void;
  } = {
    name: "mock",
    contacts,
    async requestConfirmation({ email, season, preferenceToken }) {
      if (failing) throw new ProviderError("Mock provider failure.", 503);
      const existing = contacts.get(email);
      contacts.set(email, {
        id: existing?.id ?? String(nextId++),
        season,
        confirmed: existing?.confirmed ?? false,
        blocked: existing?.blocked ?? false,
        preferenceToken,
      });
      console.info("[newsletter:mock] confirmation email not sent (mock provider):", maskEmail(email));
    },
    async getContact(email) {
      if (failing) throw new ProviderError("Mock provider failure.", 503);
      const contact = contacts.get(email);
      if (!contact) return { kind: "not-found" };
      return {
        kind: "contact",
        providerSubscriberId: contact.id,
        blocked: contact.blocked,
        active: contact.confirmed && !contact.blocked,
      };
    },
    async updateSeason({ email, season }) {
      if (failing) throw new ProviderError("Mock provider failure.", 503);
      const contact = contacts.get(email);
      if (contact) contact.season = season;
    },
    async unsubscribe(email) {
      if (failing) throw new ProviderError("Mock provider failure.", 503);
      const contact = contacts.get(email);
      if (contact) contact.blocked = true;
    },
    confirm(email) {
      const contact = contacts.get(email);
      if (contact) contact.confirmed = true;
    },
    block(email) {
      const contact = contacts.get(email);
      if (contact) contact.blocked = true;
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
