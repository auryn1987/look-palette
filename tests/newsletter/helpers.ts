import { convexTest } from "convex-test";
import schema from "../../convex/schema";
import { NEWSLETTER_CONSENT, type NewsletterSeason } from "../../convex/newsletterModel";
import { createMockProvider } from "@/lib/newsletter/provider";
import type { NewsletterDeps } from "@/lib/newsletter/service";

export const SECRET = "test-server-secret-0123456789abcdef0123456789";
export const KEY_SECRET = "test-client-key-secret-0123456789abcdef0123";
export const CLIENT_KEY = "a".repeat(64);
export const TOKEN_HASH = "b".repeat(64);

const modules = import.meta.glob(["../../convex/**/*.{js,ts}", "!../../convex/**/*.d.ts"]);

/** A backend with the newsletter switched on (NEWSLETTER_BACKEND_ENABLED). */
export function newBackend() {
  process.env.CONVEX_SERVER_SECRET = SECRET;
  process.env.NEWSLETTER_BACKEND_ENABLED = "true";
  delete process.env.CONVEX_SERVER_SECRET_PREVIOUS;
  delete process.env.FORM_AUTH_REQUIRED;
  return convexTest(schema, modules);
}

export type TestBackend = ReturnType<typeof newBackend>;

export function signupArgs(overrides: Partial<{
  email: string;
  season: NewsletterSeason;
  source: string;
  clientKey: string;
  serverSecret: string;
  consentTextVersion: string;
}> = {}) {
  return {
    serverSecret: SECRET,
    clientKey: CLIENT_KEY,
    email: "person@example.com",
    season: "soft-autumn" as NewsletterSeason,
    source: "newsletter-page",
    consent: true as const,
    consentTextVersion: NEWSLETTER_CONSENT.version,
    ...overrides,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyCall = (ref: unknown, args: unknown) => Promise<any>;

export function serviceDeps(t: TestBackend) {
  const provider = createMockProvider();
  const deps: NewsletterDeps = {
    serverSecret: SECRET,
    clientKeySecret: KEY_SECRET,
    provider,
    backend: {
      // convex-test's typings use rest arguments; the calls are identical.
      mutation: (ref, args) => (t.mutation as AnyCall)(ref, args),
      query: (ref, args) => (t.query as AnyCall)(ref, args),
    },
  };
  return { deps, provider };
}

export async function subscriberByEmail(t: TestBackend, email: string) {
  return t.run((ctx) =>
    ctx.db
      .query("subscribers")
      .withIndex("by_email", (q) => q.eq("email", email))
      .unique(),
  );
}

export async function eventsFor(t: TestBackend, subscriberId: string) {
  return t.run((ctx) =>
    ctx.db
      .query("subscriberEvents")
      .withIndex("by_subscriber", (q) => q.eq("subscriberId", subscriberId))
      .collect(),
  );
}
