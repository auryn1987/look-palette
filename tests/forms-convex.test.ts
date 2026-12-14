// @vitest-environment edge-runtime
import { afterEach, describe, expect, it, vi } from "vitest";
import { api, internal } from "../convex/_generated/api";
import { FORM_RATE_LIMITS } from "../convex/formModel";
import { RATE_LIMIT_RETENTION_MS } from "../convex/rateLimits";
import { CLIENT_KEY, SECRET, type TestBackend, newBackend } from "./newsletter/helpers";

/*
 * T14.6 PR B: the form mutations (convex/waitlist.ts, convex/contact.ts) and
 * server authentication (convex/serverAuth.ts), called directly, as a caller
 * that skips the website would.
 */

afterEach(() => {
  vi.useRealTimers();
});

const signup = { email: "person@example.com", source: "home" };
const message = { firstName: "Ada", lastName: "Lovelace", email: "ada@example.com", message: "Hello, a question about palettes." };
const auth = { serverSecret: SECRET, clientKey: CLIENT_KEY };

const subscribe = (t: TestBackend, args: Record<string, unknown> = {}) =>
  t.mutation(api.waitlist.subscribe, { ...signup, ...auth, ...args } as never);
const submit = (t: TestBackend, args: Record<string, unknown> = {}) =>
  t.mutation(api.contact.submit, { ...message, ...auth, ...args } as never);

const rows = <T extends "waitlist" | "contactMessages" | "rateLimits">(t: TestBackend, table: T) =>
  t.run((ctx) => ctx.db.query(table).collect());

function enforce() {
  process.env.FORM_AUTH_REQUIRED = "true";
}

describe("every public Convex function", () => {
  // Registered functions carry isPublic; anything new must be added here and
  // to the authentication tests below.
  const modules = import.meta.glob(["../convex/*.ts"], { eager: true }) as Record<string, Record<string, unknown>>;
  const publicFunctions = Object.entries(modules).flatMap(([file, exports]) =>
    Object.entries(exports)
      .filter(([, value]) => (value as { isPublic?: boolean })?.isPublic)
      .map(([name]) => `${file.replace(/^.*\/(\w+)\.ts$/, "$1")}:${name}`),
  );

  // Shop functions: authentication tested in shop-store-convex.test.ts and
  // shop-usage.test.ts.
  it("is one of the 29 known, authenticated functions", () => {
    expect(publicFunctions.sort()).toEqual(
      [
        "contact:submit",
        "waitlist:subscribe",
        ...[
          "applyProviderObservation",
          "issuePreferenceToken",
          "linkAppAccount",
          "pendingProviderWork",
          "preferencesByToken",
          "providerReadTicket",
          "recordAttributesSynced",
          "recordConfirmationRequest",
          "recordProviderUnsubscribed",
          "recordSeasonSynced",
          "requestSignup",
          "unsubscribeByToken",
          "updateSeasonByToken",
        ].map((name) => `newsletter:${name}`),
        ...[
          "clearDecision",
          "exportSnapshot",
          "getColourway",
          "getDecision",
          "history",
          "importSnapshot",
          "listColourways",
          "listDecisions",
          "recordDecision",
          "retireColourway",
          "saveColourway",
        ].map((name) => `shop:${name}`),
        ...["pause", "reserve", "status"].map((name) => `providerUsage:${name}`),
      ].sort(),
    );
  });
});

describe("form authentication", () => {
  it.each([
    ["waitlist", subscribe],
    ["contact", submit],
  ] as const)("%s: before enforcement, accepts calls without a secret but never a wrong one", async (_name, call) => {
    const t = newBackend();
    expect((await call(t, { serverSecret: undefined, clientKey: undefined })).outcome).toBe("accepted");
    expect((await call(t)).outcome).toBe("accepted");
    await expect(call(t, { serverSecret: "x".repeat(40) })).rejects.toThrow(/Unauthorized/);
    await expect(call(t, { clientKey: "not-a-key" })).rejects.toThrow(/Invalid request/);
  });

  it.each([
    ["waitlist", subscribe],
    ["contact", submit],
  ] as const)("%s: once FORM_AUTH_REQUIRED is on, rejects missing or invalid authentication", async (_name, call) => {
    const t = newBackend();
    enforce();
    await expect(call(t, { serverSecret: undefined })).rejects.toThrow(/Unauthorized/);
    await expect(call(t, { serverSecret: "" })).rejects.toThrow(/Unauthorized/);
    await expect(call(t, { serverSecret: "x".repeat(40) })).rejects.toThrow(/Unauthorized/);
    await expect(call(t, { serverSecret: SECRET.slice(0, -1) })).rejects.toThrow(/Unauthorized/);
    await expect(call(t, { clientKey: undefined })).rejects.toThrow(/Invalid request/);
    expect(await rows(t, "rateLimits")).toEqual([]);
    expect((await call(t)).outcome).toBe("accepted");
  });

  it("only the switch value \"true\" enforces", async () => {
    const t = newBackend();
    for (const value of ["1", "TRUE", "yes", ""]) {
      process.env.FORM_AUTH_REQUIRED = value;
      expect((await subscribe(t, { serverSecret: undefined, email: `p${value}@example.com` })).outcome).toBe("accepted");
    }
  });

  it("fails closed when the deployment has no secret (a staging secret is useless in production)", async () => {
    const t = newBackend();
    delete process.env.CONVEX_SERVER_SECRET;
    await expect(subscribe(t)).rejects.toThrow(/Unauthorized/);
    process.env.CONVEX_SERVER_SECRET = "p".repeat(40);
    await expect(subscribe(t)).rejects.toThrow(/Unauthorized/);
    enforce();
    await expect(subscribe(t, { serverSecret: undefined })).rejects.toThrow(/Unauthorized/);
  });

  it("accepts the previous secret only while CONVEX_SERVER_SECRET_PREVIOUS is set", async () => {
    const t = newBackend();
    enforce();
    process.env.CONVEX_SERVER_SECRET = "n".repeat(40);
    process.env.CONVEX_SERVER_SECRET_PREVIOUS = SECRET;
    expect((await subscribe(t)).outcome).toBe("accepted");
    expect((await subscribe(t, { serverSecret: "n".repeat(40) })).outcome).toBe("accepted");
    delete process.env.CONVEX_SERVER_SECRET_PREVIOUS;
    await expect(subscribe(t)).rejects.toThrow(/Unauthorized/);
  });

  it("does not open the newsletter with the form secret", async () => {
    const t = newBackend();
    delete process.env.NEWSLETTER_BACKEND_ENABLED;
    enforce();
    expect((await subscribe(t)).outcome).toBe("accepted");
    await expect(
      t.mutation(api.newsletter.requestSignup, {
        serverSecret: SECRET,
        clientKey: CLIENT_KEY,
        email: "person@example.com",
        season: "unknown",
        source: "newsletter-page",
        consent: true,
        consentTextVersion: "x",
      }),
    ).rejects.toThrow();
    expect(await t.run((ctx) => ctx.db.query("subscribers").collect())).toEqual([]);
  });
});

describe("waitlist", () => {
  it("returns the same outcome for a new and an already-listed address, storing one row", async () => {
    const t = newBackend();
    const first = await subscribe(t);
    const second = await subscribe(t, { email: " PERSON@example.com " });
    expect(first).toEqual({ outcome: "accepted" });
    expect(second).toEqual(first);
    expect(await rows(t, "waitlist")).toHaveLength(1);
  });

  it("stores one row for concurrent signups of the same address", async () => {
    const t = newBackend();
    const results = await Promise.all(
      ["a", "b", "c", "d"].map((n) => subscribe(t, { clientKey: n.repeat(64) })),
    );
    expect(new Set(results.map((result) => result.outcome))).toEqual(new Set(["accepted"]));
    expect(await rows(t, "waitlist")).toHaveLength(1);
  });

  it("validates again for direct callers: allow-listed source, dropped tags, invalid email", async () => {
    const t = newBackend();
    await subscribe(t, { source: "<script>", utmSource: "x".repeat(101), utmCampaign: "spring_2027" });
    const [row] = await rows(t, "waitlist");
    expect(row).toMatchObject({ email: "person@example.com", source: "other", utmCampaign: "spring_2027" });
    expect(row.utmSource).toBeUndefined();

    expect(await subscribe(t, { email: "not-an-email" })).toEqual({ outcome: "invalid" });
    expect(await subscribe(t, { email: `${"a".repeat(250)}@example.com` })).toEqual({ outcome: "invalid" });
    expect(await rows(t, "waitlist")).toHaveLength(1);
  });

  it("limits each client, counting invalid calls, and recovers after the window", async () => {
    vi.useFakeTimers();
    const t = newBackend();
    const { max, windowMs } = FORM_RATE_LIMITS.waitlistPerClient;
    for (let n = 0; n < max - 1; n += 1) expect((await subscribe(t, { email: `p${n}@example.com` })).outcome).toBe("accepted");
    expect((await subscribe(t, { email: "bad" })).outcome).toBe("invalid");
    expect((await subscribe(t, { email: "late@example.com" })).outcome).toBe("rate-limited");
    expect((await subscribe(t, { email: "late@example.com", clientKey: "c".repeat(64) })).outcome).toBe("accepted");

    vi.advanceTimersByTime(windowMs);
    expect((await subscribe(t, { email: "late@example.com" })).outcome).toBe("accepted");
  });

  it("applies the global limit, also to calls without a client key, and recovers after the hour", async () => {
    vi.useFakeTimers();
    const t = newBackend();
    const { max, windowMs } = FORM_RATE_LIMITS.waitlistGlobal;
    // A blocked client does not use up the global allowance.
    for (let n = 0; n < max; n += 1) {
      const clientKey = n.toString(16).padStart(64, "0");
      expect((await subscribe(t, { email: `p${n}@example.com`, clientKey })).outcome).toBe("accepted");
    }
    expect((await subscribe(t, { email: "late@example.com", clientKey: "e".repeat(64) })).outcome).toBe("rate-limited");
    expect((await subscribe(t, { email: "late@example.com", serverSecret: undefined, clientKey: undefined })).outcome).toBe(
      "rate-limited",
    );
    vi.advanceTimersByTime(windowMs);
    expect((await subscribe(t, { email: "late@example.com", clientKey: "e".repeat(64) })).outcome).toBe("accepted");
  }, 30_000);
});

describe("contact", () => {
  it("stores an identical message only once within the duplicate window", async () => {
    vi.useFakeTimers();
    const t = newBackend();
    expect(await submit(t)).toEqual({ outcome: "accepted" });
    expect(await submit(t, { clientKey: "d".repeat(64), firstName: "Augusta" })).toEqual({ outcome: "accepted" });
    expect(await rows(t, "contactMessages")).toHaveLength(1);

    expect(await submit(t, { message: "A different question about palettes." })).toEqual({ outcome: "accepted" });
    expect(await rows(t, "contactMessages")).toHaveLength(2);

    vi.advanceTimersByTime(FORM_RATE_LIMITS.contactDuplicateWindowMs);
    expect(await submit(t, { clientKey: "d".repeat(64) })).toEqual({ outcome: "accepted" });
    expect(await rows(t, "contactMessages")).toHaveLength(3);
  });

  it("keeps a hash of the message, not the message, in rateLimits", async () => {
    const t = newBackend();
    await submit(t);
    const keys = (await rows(t, "rateLimits")).map((row) => row.key);
    expect(keys).toEqual(expect.arrayContaining([`contact:client:${CLIENT_KEY}`, "contact:global"]));
    const fingerprint = keys.find((key) => key.startsWith("contact:message:"));
    expect(fingerprint).toMatch(/^contact:message:[a-f0-9]{64}$/);
    expect(JSON.stringify(keys)).not.toMatch(/ada|palettes/i);
  });

  it("limits each client, counting invalid calls", async () => {
    const t = newBackend();
    const { max } = FORM_RATE_LIMITS.contactPerClient;
    expect((await submit(t, { message: "short" })).outcome).toBe("invalid");
    for (let n = 1; n < max; n += 1) expect((await submit(t, { message: `Question number ${n} about palettes.` })).outcome).toBe("accepted");
    expect((await submit(t, { message: "One more question about palettes." })).outcome).toBe("rate-limited");
    expect(await rows(t, "contactMessages")).toHaveLength(max - 1);
  });

  it("applies the global limit", async () => {
    const t = newBackend();
    const { max } = FORM_RATE_LIMITS.contactGlobal;
    for (let n = 0; n < max; n += 1) {
      const clientKey = n.toString(16).padStart(64, "0");
      expect((await submit(t, { clientKey, message: `Question number ${n} about palettes.` })).outcome).toBe("accepted");
    }
    expect((await submit(t, { clientKey: "f".repeat(64) })).outcome).toBe("rate-limited");
  }, 30_000);
});

describe("rate-limit purge", () => {
  it("deletes form rows (client keys, fingerprints) after the retention period, keeping recent ones", async () => {
    vi.useFakeTimers();
    const t = newBackend();
    await subscribe(t);
    await submit(t);
    expect(await rows(t, "rateLimits")).toHaveLength(5);

    vi.advanceTimersByTime(RATE_LIMIT_RETENTION_MS - 1000);
    await subscribe(t, { clientKey: "9".repeat(64) });
    expect(await t.mutation(internal.rateLimits.purgeExpired, {})).toBe(0);

    vi.advanceTimersByTime(2000);
    // The later signup started a new global window, so that row stays too.
    expect(await t.mutation(internal.rateLimits.purgeExpired, {})).toBe(4);
    expect((await rows(t, "rateLimits")).map((row) => row.key).sort()).toEqual(
      [`waitlist:client:${"9".repeat(64)}`, "waitlist:global"].sort(),
    );
  });

  it("keeps going when there are more rows than one batch", async () => {
    vi.useFakeTimers();
    const t = newBackend();
    await t.run(async (ctx) => {
      for (let n = 0; n < 501; n += 1) await ctx.db.insert("rateLimits", { key: `old:${n}`, windowStart: 0, count: 1 });
    });
    vi.setSystemTime(RATE_LIMIT_RETENTION_MS + 1);
    expect(await t.mutation(internal.rateLimits.purgeExpired, {})).toBe(500);
    await t.finishAllScheduledFunctions(vi.runAllTimers);
    expect(await rows(t, "rateLimits")).toEqual([]);
  });
});
