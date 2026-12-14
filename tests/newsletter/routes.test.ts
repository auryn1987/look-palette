// @vitest-environment edge-runtime
import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NEWSLETTER_CONSENT } from "../../convex/newsletterModel";
import { resetSharedMockProvider, resolveNewsletterProvider } from "@/lib/newsletter/provider";
import { type AnyCall, KEY_SECRET, SECRET, type TestBackend, newBackend, subscriberByEmail } from "./helpers";

const backend = vi.hoisted(() => ({ current: null as unknown as TestBackend }));
const deferred = vi.hoisted(() => ({ tasks: [] as Array<() => Promise<void>> }));

// after() runs work once the response is sent; here the tests run it explicitly.
vi.mock("next/server", async (importOriginal) => ({
  ...(await importOriginal<typeof import("next/server")>()),
  after: (task: () => Promise<void>) => {
    deferred.tasks.push(task);
  },
}));

async function runDeferred() {
  const tasks = deferred.tasks.splice(0);
  for (const task of tasks) await task();
}

vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    mutation = (ref: unknown, args: unknown) => (backend.current.mutation as AnyCall)(ref, args);
    query = (ref: unknown, args: unknown) => (backend.current.query as AnyCall)(ref, args);
  },
}));

import { POST as subscribe } from "@/app/api/newsletter/subscribe/route";
import { POST as preferences } from "@/app/api/newsletter/preferences/route";
import { POST as webhook } from "@/app/api/newsletter/webhook/route";
import { POST as reconcileRoute } from "@/app/api/newsletter/reconcile/route";

const WEBHOOK_TOKEN = "w".repeat(48);
const RECONCILE_TOKEN = "r".repeat(48);

function post(path: string, body: unknown, headers: Record<string, string> = {}) {
  return new NextRequest(`https://staging.example${path}`, {
    method: "POST",
    headers: { "content-type": "application/json", "x-forwarded-for": "203.0.113.9", ...headers },
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

const signup = (overrides: Record<string, unknown> = {}) => ({
  email: "person@example.com",
  season: "clear-spring",
  source: "newsletter-page",
  consent: true,
  consentTextVersion: NEWSLETTER_CONSENT.version,
  ...overrides,
});

beforeEach(() => {
  deferred.tasks.length = 0;
  backend.current = newBackend();
  vi.stubEnv("CONVEX_URL", "https://dev-example.convex.cloud");
  vi.stubEnv("CONVEX_SERVER_SECRET", SECRET);
  vi.stubEnv("RATE_LIMIT_KEY_SECRET", KEY_SECRET);
  vi.stubEnv("NEWSLETTER_WEBHOOK_TOKEN", WEBHOOK_TOKEN);
  vi.stubEnv("NEWSLETTER_RECONCILE_TOKEN", RECONCILE_TOKEN);
  vi.spyOn(console, "info").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  resetSharedMockProvider();
});

describe("POST /api/newsletter/subscribe", () => {
  it("gives byte-identical answers for a new and a duplicate signup, no faster than the floor", async () => {
    const answers = [];
    for (let index = 0; index < 3; index += 1) {
      const started = Date.now();
      const response = await subscribe(post("/api/newsletter/subscribe", signup(), { "x-forwarded-for": `203.0.113.${index}` }));
      answers.push({ status: response.status, body: await response.text(), elapsed: Date.now() - started });
    }
    expect(new Set(answers.map(({ status, body }) => `${status} ${body}`)).size).toBe(1);
    expect(answers[0].status).toBe(202);
    expect(answers.every(({ elapsed }) => elapsed >= 550)).toBe(true);
    expect(await subscriberByEmail(backend.current, "person@example.com")).toMatchObject({ status: "pending", season: "clear-spring" });

    // The provider is only called after the responses were sent.
    const mock = resolveNewsletterProvider().provider as ReturnType<typeof import("@/lib/newsletter/provider").createMockProvider>;
    expect(mock.contacts.size).toBe(0);
    expect(deferred.tasks).toHaveLength(3);
    await runDeferred();
    expect(mock.contacts.has("person@example.com")).toBe(true);
  });

  it("answers the same when the provider is down (the failure happens after the response)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const mock = resolveNewsletterProvider().provider as ReturnType<typeof import("@/lib/newsletter/provider").createMockProvider>;
    mock.setFailing(true);
    const response = await subscribe(post("/api/newsletter/subscribe", signup()));
    expect(response.status).toBe(202);
    await runDeferred();
    expect(await subscriberByEmail(backend.current, "person@example.com")).toMatchObject({ providerConfirmationPending: true });
  });

  it("stores only hashed client keys, never IP addresses", async () => {
    await subscribe(post("/api/newsletter/subscribe", signup()));
    const limits = await backend.current.run((ctx) => ctx.db.query("rateLimits").collect());
    expect(JSON.stringify(limits)).not.toContain("203.0.113.9");
    expect(limits.map(({ key }) => key)).toEqual(expect.arrayContaining([expect.stringMatching(/^signup:client:[a-f0-9]{64}$/)]));
  });

  it("returns 429 once a client exceeds the persistent limit", async () => {
    const statuses = [];
    for (let index = 0; index < 6; index += 1) {
      statuses.push((await subscribe(post("/api/newsletter/subscribe", signup({ email: `p${index}@example.com` })))).status);
    }
    expect(statuses).toEqual([202, 202, 202, 202, 202, 429]);
  }, 15_000);

  it.each([
    ["missing consent", signup({ consent: false })],
    ["an invalid season", signup({ season: "summer" })],
    ["an invalid email", signup({ email: "x@" })],
    ["malformed JSON", "{"],
  ])("rejects %s with 400 and writes nothing", async (_label, body) => {
    const response = await subscribe(post("/api/newsletter/subscribe", body));
    expect(response.status).toBe(400);
    expect(await backend.current.run((ctx) => ctx.db.query("subscribers").collect())).toEqual([]);
  });

  it("rejects cross-origin and non-JSON requests", async () => {
    expect((await subscribe(post("/api/newsletter/subscribe", signup(), { origin: "https://evil.example" }))).status).toBe(400);
    expect((await subscribe(post("/api/newsletter/subscribe", signup(), { "content-type": "text/plain" }))).status).toBe(400);
  });

  it("rejects oversized bodies", async () => {
    const response = await subscribe(post("/api/newsletter/subscribe", signup({ padding: "x".repeat(10_000) })));
    expect(response.status).toBe(400);
  });

  it("fails closed (503) without a Convex server secret or client-key secret", async () => {
    vi.stubEnv("CONVEX_SERVER_SECRET", "");
    expect((await subscribe(post("/api/newsletter/subscribe", signup()))).status).toBe(503);
    vi.stubEnv("CONVEX_SERVER_SECRET", SECRET);
    vi.stubEnv("RATE_LIMIT_KEY_SECRET", "");
    expect((await subscribe(post("/api/newsletter/subscribe", signup()))).status).toBe(503);
  });

  it("answers 503 and writes nothing when the Convex backend gate is off, even with both secrets", async () => {
    delete process.env.NEWSLETTER_BACKEND_ENABLED;
    const response = await subscribe(post("/api/newsletter/subscribe", signup()));
    expect(response.status).toBe(503);
    expect(await backend.current.run((ctx) => ctx.db.query("subscribers").collect())).toEqual([]);
    expect(await backend.current.run((ctx) => ctx.db.query("rateLimits").collect())).toEqual([]);
    expect(deferred.tasks).toHaveLength(0);
  });

  it("returns 503, not details, when the backend fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.spyOn(backend.current, "mutation").mockRejectedValueOnce(new Error("network down https://secret.convex.cloud"));
    const response = await subscribe(post("/api/newsletter/subscribe", signup()));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("convex.cloud");
  });

  it("is a 404 in production while the newsletter is not launched", async () => {
    vi.stubEnv("LOOK_PALETTE_ENV", "production");
    vi.stubEnv("CONVEX_PROD_URL", "https://prod-example.convex.cloud");
    expect((await subscribe(post("/api/newsletter/subscribe", signup()))).status).toBe(404);
    expect((await preferences(post("/api/newsletter/preferences", { token: "x", action: "view" }))).status).toBe(404);
    expect((await webhook(post("/api/newsletter/webhook", {}, { authorization: `Bearer ${WEBHOOK_TOKEN}` }))).status).toBe(404);
    expect((await reconcileRoute(post("/api/newsletter/reconcile", {}, { authorization: `Bearer ${RECONCILE_TOKEN}` }))).status).toBe(404);
    expect(await backend.current.run((ctx) => ctx.db.query("subscribers").collect())).toEqual([]);
  });
});

describe("POST /api/newsletter/webhook", () => {
  it("requires the bearer token", async () => {
    expect((await webhook(post("/api/newsletter/webhook", { event: "unsubscribe", email: "a@b.co" }))).status).toBe(401);
    expect(
      (await webhook(post("/api/newsletter/webhook", { event: "unsubscribe", email: "a@b.co" }, { authorization: "Bearer wrong" }))).status,
    ).toBe(401);
    vi.stubEnv("NEWSLETTER_WEBHOOK_TOKEN", "");
    expect(
      (await webhook(post("/api/newsletter/webhook", { event: "unsubscribe", email: "a@b.co" }, { authorization: "Bearer " }))).status,
    ).toBe(401);
  });

  it("confirms and unsubscribes from the provider's state, not the payload", async () => {
    const auth = { authorization: `Bearer ${WEBHOOK_TOKEN}` };
    await subscribe(post("/api/newsletter/subscribe", signup()));
    await runDeferred();
    const mock = resolveNewsletterProvider().provider as ReturnType<typeof import("@/lib/newsletter/provider").createMockProvider>;

    await webhook(post("/api/newsletter/webhook", { event: "list_addition", email: "person@example.com" }, auth));
    expect(await subscriberByEmail(backend.current, "person@example.com")).toMatchObject({ status: "pending" });

    mock.confirm("person@example.com");
    const response = await webhook(post("/api/newsletter/webhook", { event: "list_addition", email: "person@example.com" }, auth));
    expect(response.status).toBe(200);
    expect(await subscriberByEmail(backend.current, "person@example.com")).toMatchObject({ status: "subscribed" });

    mock.block("person@example.com");
    await webhook(post("/api/newsletter/webhook", [{ event: "unsubscribe", email: "person@example.com" }], auth));
    expect(await subscriberByEmail(backend.current, "person@example.com")).toMatchObject({ status: "unsubscribed" });
  });

  it("asks the provider to retry (503) when processing fails", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    await subscribe(post("/api/newsletter/subscribe", signup()));
    await runDeferred();
    const mock = resolveNewsletterProvider().provider as ReturnType<typeof import("@/lib/newsletter/provider").createMockProvider>;
    mock.setFailing(true);
    const response = await webhook(
      post("/api/newsletter/webhook", { event: "unsubscribe", email: "person@example.com" }, { authorization: `Bearer ${WEBHOOK_TOKEN}` }),
    );
    expect(response.status).toBe(503);
  });

  it("acknowledges events for unknown addresses without calling the provider", async () => {
    const mock = resolveNewsletterProvider().provider as ReturnType<typeof import("@/lib/newsletter/provider").createMockProvider>;
    const lookups = vi.spyOn(mock, "getContact");
    const response = await webhook(
      post("/api/newsletter/webhook", { event: "unsubscribe", email: "stranger@example.com" }, { authorization: `Bearer ${WEBHOOK_TOKEN}` }),
    );
    expect(response.status).toBe(200);
    expect(lookups).not.toHaveBeenCalled();
  });

});

describe("POST /api/newsletter/preferences", () => {
  it("returns the same 404 for malformed and unknown tokens", async () => {
    const malformed = await preferences(post("/api/newsletter/preferences", { token: "abc", action: "view" }));
    const unknown = await preferences(post("/api/newsletter/preferences", { token: "A".repeat(43), action: "view" }));
    expect(malformed.status).toBe(404);
    expect(unknown.status).toBe(404);
    expect(await malformed.text()).toBe(await unknown.text());
  });

  it("views and changes preferences with the token issued after confirmation", async () => {
    await subscribe(post("/api/newsletter/subscribe", signup()));
    await runDeferred();
    const mock = resolveNewsletterProvider().provider as ReturnType<typeof import("@/lib/newsletter/provider").createMockProvider>;
    mock.confirm("person@example.com");
    await webhook(
      post("/api/newsletter/webhook", { event: "list_addition", email: "person@example.com" }, { authorization: `Bearer ${WEBHOOK_TOKEN}` }),
    );
    const token = mock.contacts.get("person@example.com")!.attributes.preferenceToken!;

    const view = await preferences(post("/api/newsletter/preferences", { token, action: "view" }));
    expect(await view.json()).toEqual({ maskedEmail: "p•••••@example.com", season: "clear-spring", status: "subscribed" });

    const update = await preferences(post("/api/newsletter/preferences", { token, action: "update-season", season: "unknown" }));
    expect(update.status).toBe(200);
    expect(await subscriberByEmail(backend.current, "person@example.com")).toMatchObject({ season: "unknown" });
  });
});

describe("POST /api/newsletter/reconcile", () => {
  it("requires its own token", async () => {
    expect((await reconcileRoute(post("/api/newsletter/reconcile", {}))).status).toBe(401);
    expect(
      (await reconcileRoute(post("/api/newsletter/reconcile", {}, { authorization: `Bearer ${WEBHOOK_TOKEN}` }))).status,
    ).toBe(401);
    const response = await reconcileRoute(post("/api/newsletter/reconcile", {}, { authorization: `Bearer ${RECONCILE_TOKEN}` }));
    expect(await response.json()).toEqual({ unsubscribes: 0, confirmations: 0, attributes: 0, seasons: 0, swept: 0, failures: 0 });
  });
});
