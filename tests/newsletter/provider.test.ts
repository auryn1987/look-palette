import { afterEach, describe, expect, it, vi } from "vitest";
import { NEWSLETTER_CONSENT, decideSignup, reconcile } from "../../convex/newsletterModel";
import { isNewsletterEnabled, newsletterLaunched } from "@/lib/newsletter/access";
import { createBrevoProvider, resetSharedMockProvider, resolveNewsletterProvider } from "@/lib/newsletter/provider";
import { parsePreferences, parseSignup } from "@/lib/newsletter/service";
import { hasBearer, isAcceptableBrowserRequest } from "@/lib/newsletter/http";
import { randomToken, timingSafeEqual } from "@/lib/newsletter/security";

afterEach(() => resetSharedMockProvider());

function fakeFetch(responses: Array<{ status: number; body?: unknown }>) {
  const calls: Array<{ url: string; method: string; headers: Record<string, string>; body?: unknown }> = [];
  const fetch = vi.fn(async (url: string, init: RequestInit) => {
    calls.push({
      url,
      method: init.method!,
      headers: init.headers as Record<string, string>,
      body: init.body ? JSON.parse(init.body as string) : undefined,
    });
    const next = responses.shift() ?? { status: 200 };
    return new Response(next.body === undefined ? null : JSON.stringify(next.body), { status: next.status });
  });
  return { fetch: fetch as unknown as typeof globalThis.fetch, calls };
}

const brevoConfig = { apiKey: "xkeysib-test", listId: 7, doiTemplateId: 12, redirectionUrl: "https://lookpalette.com/newsletter/confirmed" };

describe("Brevo adapter", () => {
  it("requests double opt-in with the season, Look Palette id and confirmation nonce (no token)", async () => {
    const { fetch, calls } = fakeFetch([{ status: 201 }]);
    await createBrevoProvider({ ...brevoConfig, fetch }).requestConfirmation({
      email: "person@example.com",
      season: "warm-autumn",
      subscriberId: "sub_1",
      confirmationNonce: "nonce-1",
    });
    expect(calls).toEqual([
      {
        url: "https://api.brevo.com/v3/contacts/doubleOptinConfirmation",
        method: "POST",
        headers: expect.objectContaining({ "api-key": "xkeysib-test" }),
        body: {
          email: "person@example.com",
          includeListIds: [7],
          templateId: 12,
          redirectionUrl: brevoConfig.redirectionUrl,
          attributes: { SEASON: "warm-autumn", LP_ID: "sub_1", LP_DOI_NONCE: "nonce-1" },
        },
      },
    ]);
    expect(JSON.stringify(calls)).not.toContain("LP_PREF_TOKEN");
  });

  it("reads list membership, blocklist, list-level unsubscribe and the confirmation nonce", async () => {
    const { fetch, calls } = fakeFetch([
      { status: 200, body: { id: 5, emailBlacklisted: false, listIds: [7], attributes: { LP_DOI_NONCE: "n1" } } },
      { status: 200, body: { id: 5, emailBlacklisted: true, listIds: [7] } },
      { status: 200, body: { id: 5, emailBlacklisted: false, listIds: [3] } },
      { status: 200, body: { id: 5, emailBlacklisted: false, listIds: [], listUnsubscribed: [7] } },
      { status: 404, body: { code: "document_not_found" } },
    ]);
    const brevo = createBrevoProvider({ ...brevoConfig, fetch });
    expect(await brevo.getContact("a+b@example.com")).toEqual({
      kind: "contact",
      providerSubscriberId: "5",
      active: true,
      blocked: false,
      confirmationNonce: "n1",
    });
    expect(await brevo.getContact("a@example.com")).toEqual({ kind: "contact", providerSubscriberId: "5", active: false, blocked: true });
    expect(await brevo.getContact("a@example.com")).toEqual({ kind: "contact", providerSubscriberId: "5", active: false, blocked: false });
    expect(await brevo.getContact("a@example.com")).toEqual({
      kind: "contact",
      providerSubscriberId: "5",
      active: false,
      blocked: true,
      blockReason: "unsubscribed",
    });
    expect(await brevo.getContact("a@example.com")).toEqual({ kind: "not-found" });
    expect(calls[0].url).toBe("https://api.brevo.com/v3/contacts/a%2Bb%40example.com?identifierType=email_id");
  });

  it("throws on API errors instead of guessing", async () => {
    const { fetch } = fakeFetch([{ status: 500 }, { status: 401 }, { status: 400 }]);
    const brevo = createBrevoProvider({ ...brevoConfig, fetch });
    await expect(brevo.getContact("a@example.com")).rejects.toThrow(/lookup failed/);
    await expect(
      brevo.requestConfirmation({ email: "a@example.com", season: "unknown", subscriberId: "s", confirmationNonce: "n" }),
    ).rejects.toThrow();
    await expect(brevo.unsubscribe("a@example.com")).rejects.toThrow();
  });

  it("never un-blocks or adds list memberships outside double opt-in", async () => {
    const { fetch, calls } = fakeFetch([]);
    const brevo = createBrevoProvider({ ...brevoConfig, fetch });
    await brevo.updateAttributes("a@example.com", { season: "deep-winter" });
    await brevo.updateAttributes("a@example.com", {
      season: "deep-winter",
      subscriberId: "sub_1",
      preferenceToken: "tok",
      consent: "confirmed",
    });
    await brevo.updateAttributes("a@example.com", {});
    await brevo.unsubscribe("a@example.com");
    expect(calls.map(({ method, body }) => ({ method, body }))).toEqual([
      { method: "PUT", body: { attributes: { SEASON: "deep-winter" } } },
      {
        method: "PUT",
        body: { attributes: { SEASON: "deep-winter", LP_ID: "sub_1", LP_PREF_TOKEN: "tok", LP_CONSENT: "confirmed" } },
      },
      { method: "PUT", body: { emailBlacklisted: true } },
    ]);
    for (const { body } of calls) {
      expect(JSON.stringify(body)).not.toMatch(/"emailBlacklisted":false|listIds|unlinkListIds|LP_DOI_NONCE/);
    }
  });
});

describe("provider environment isolation", () => {
  const brevoEnv = {
    BREVO_NEWSLETTER_LIST_ID: "7",
    BREVO_DOI_TEMPLATE_ID: "12",
    NEWSLETTER_CONFIRMED_URL: "https://lookpalette.com/newsletter/confirmed",
  };

  it("uses the mock by default outside production, and never in production", () => {
    expect(resolveNewsletterProvider({}).provider?.name).toBe("mock");
    expect(resolveNewsletterProvider({ LOOK_PALETTE_ENV: "preview" }).provider?.name).toBe("mock");
    expect(resolveNewsletterProvider({ LOOK_PALETTE_ENV: "production", NEWSLETTER_PROVIDER: "mock" })).toMatchObject({
      provider: null,
      reason: expect.stringMatching(/mock/),
    });
  });

  it("reads BREVO_API_KEY only in production and BREVO_STAGING_API_KEY only elsewhere", () => {
    expect(resolveNewsletterProvider({ LOOK_PALETTE_ENV: "production", ...brevoEnv, BREVO_API_KEY: "prod-key" }).provider?.name).toBe("brevo");
    expect(resolveNewsletterProvider({ LOOK_PALETTE_ENV: "production", ...brevoEnv, BREVO_STAGING_API_KEY: "staging" }).provider).toBeNull();
    expect(
      resolveNewsletterProvider({ LOOK_PALETTE_ENV: "preview", NEWSLETTER_PROVIDER: "brevo", ...brevoEnv, BREVO_API_KEY: "prod-key" }).provider,
    ).toBeNull();
    expect(
      resolveNewsletterProvider({ LOOK_PALETTE_ENV: "preview", NEWSLETTER_PROVIDER: "brevo", ...brevoEnv, BREVO_STAGING_API_KEY: "staging" }).provider?.name,
    ).toBe("brevo");
  });

  it("refuses a staging key equal to the production key", () => {
    const result = resolveNewsletterProvider({
      LOOK_PALETTE_ENV: "preview",
      NEWSLETTER_PROVIDER: "brevo",
      ...brevoEnv,
      BREVO_API_KEY: "same",
      BREVO_STAGING_API_KEY: "same",
    });
    expect(result.provider).toBeNull();
    expect(result.reason).toMatch(/Refusing the production Brevo key/);
    expect(result.reason).not.toContain("same");
  });

  it("requires the list, template and an https confirmation URL", () => {
    expect(resolveNewsletterProvider({ LOOK_PALETTE_ENV: "production", BREVO_API_KEY: "k" }).provider).toBeNull();
    expect(
      resolveNewsletterProvider({ LOOK_PALETTE_ENV: "production", BREVO_API_KEY: "k", ...brevoEnv, NEWSLETTER_CONFIRMED_URL: "http://x" }).provider,
    ).toBeNull();
  });
});

describe("launch gate", () => {
  it("is not launched", () => {
    expect(newsletterLaunched).toBe(false);
  });

  it("is off in every production configuration and on in previews and local builds", () => {
    expect(isNewsletterEnabled({ LOOK_PALETTE_ENV: "production" })).toBe(false);
    expect(isNewsletterEnabled({ VERCEL: "1", VERCEL_ENV: "production" })).toBe(false);
    expect(isNewsletterEnabled({ LOOK_PALETTE_ENV: "preview" })).toBe(true);
    expect(isNewsletterEnabled({ VERCEL: "1", VERCEL_ENV: "preview" })).toBe(true);
    expect(isNewsletterEnabled({})).toBe(true);
    expect(isNewsletterEnabled({ LOOK_PALETTE_ENV: "production" }, true)).toBe(true);
  });
});

describe("input validation", () => {
  const valid = {
    email: " Person@Example.com ",
    season: "deep-autumn",
    source: "newsletter-page",
    consent: true,
    consentTextVersion: NEWSLETTER_CONSENT.version,
  };

  it("accepts a valid signup and normalises the address", () => {
    expect(parseSignup(valid)).toEqual({ ok: true, value: { ...valid, email: "person@example.com", consent: undefined } });
  });

  it.each([
    ["no body", null],
    ["bad email", { ...valid, email: "nope" }],
    ["very long email", { ...valid, email: `${"a".repeat(250)}@example.com` }],
    ["season family only", { ...valid, season: "autumn" }],
    ["missing season", { ...valid, season: undefined }],
    ["consent as a string", { ...valid, consent: "true" }],
    ["no consent", { ...valid, consent: false }],
    ["old consent wording", { ...valid, consentTextVersion: "2020-01-01" }],
    ["unknown source", { ...valid, source: "waitlist" }],
  ])("rejects %s", (_label, body) => {
    expect(parseSignup(body).ok).toBe(false);
  });

  it("validates preference requests", () => {
    const token = randomToken();
    expect(parsePreferences({ token, action: "view" })).toEqual({ token, request: { action: "view" } });
    expect(parsePreferences({ token, action: "update-season", season: "unknown" })).toBeTruthy();
    expect(parsePreferences({ token, action: "update-season", season: "spring" })).toBeNull();
    expect(parsePreferences({ token: "short", action: "view" })).toBeNull();
    expect(parsePreferences({ token, action: "resubscribe" })).toBeNull();
  });
});

describe("request checks", () => {
  it("accepts same-origin JSON only", () => {
    const post = (headers: Record<string, string>) =>
      new Request("https://lookpalette.com/api/newsletter/subscribe", { method: "POST", headers });
    expect(isAcceptableBrowserRequest(post({ "content-type": "application/json" }))).toBe(true);
    expect(isAcceptableBrowserRequest(post({ "content-type": "application/json", origin: "https://lookpalette.com" }))).toBe(true);
    expect(isAcceptableBrowserRequest(post({ "content-type": "application/json", origin: "https://evil.example" }))).toBe(false);
    expect(isAcceptableBrowserRequest(post({ "content-type": "application/x-www-form-urlencoded" }))).toBe(false);
    expect(isAcceptableBrowserRequest(post({ "content-type": "text/plain" }))).toBe(false);
  });

  it("checks bearer tokens in constant time and fails closed without a configured token", () => {
    const token = "t".repeat(40);
    const withAuth = (value?: string) =>
      new Request("https://x.test", { method: "POST", headers: value ? { authorization: value } : {} });
    expect(hasBearer(withAuth(`Bearer ${token}`), token)).toBe(true);
    expect(hasBearer(withAuth(`Bearer ${token}x`), token)).toBe(false);
    expect(hasBearer(withAuth(), token)).toBe(false);
    expect(hasBearer(withAuth("Bearer "), undefined)).toBe(false);
    expect(hasBearer(withAuth("Bearer short"), "short")).toBe(false);
    expect(timingSafeEqual("abc", "abc")).toBe(true);
    expect(timingSafeEqual("abc", "abd")).toBe(false);
  });
});

describe("subscriber rules", () => {
  it("a signup can only ever lead to a confirmation email", () => {
    expect(decideSignup(null, 0)).toEqual({ action: "create" });
    expect(decideSignup({ status: "subscribed", confirmationRequests: [] }, 0).action).toBe("ignore");
    expect(decideSignup({ status: "suppressed", confirmationRequests: [] }, 0).action).toBe("ignore");
    expect(decideSignup({ status: "unsubscribed", confirmationRequests: [] }, 0)).toEqual({ action: "request-confirmation" });
  });

  it("opt-outs win in both directions", () => {
    const active = { kind: "contact" as const, providerSubscriberId: "1", active: true, blocked: false };
    expect(reconcile({ status: "unsubscribed" }, active)).toEqual({ change: "push-unsubscribe" });
    expect(reconcile({ status: "suppressed" }, active)).toEqual({ change: "none" });
    expect(reconcile({ status: "pending", confirmationNonce: "n" }, { ...active, confirmationNonce: "n" })).toEqual({ change: "confirm" });
    expect(reconcile({ status: "pending", confirmationNonce: "n" }, active)).toEqual({ change: "none" });
    expect(reconcile({ status: "pending" }, { ...active, confirmationNonce: "n" })).toEqual({ change: "none" });
    expect(reconcile({ status: "subscribed" }, { ...active, active: false, blocked: true, blockReason: "spam_complaint" })).toEqual({
      change: "suppress",
      reason: "spam_complaint",
    });
  });
});

describe("smoke test", () => {
  it("posts the current consent version (so the no-backend check reaches the 503)", async () => {
    const { readFileSync } = await import("node:fs");
    const smoke = readFileSync(new URL("../../scripts/smoke.mjs", import.meta.url), "utf8");
    expect(smoke).toContain(`consentTextVersion: "${NEWSLETTER_CONSENT.version}"`);
  });
});
