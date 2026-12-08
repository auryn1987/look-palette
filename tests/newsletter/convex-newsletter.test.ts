// @vitest-environment edge-runtime
import { afterEach, describe, expect, it, vi } from "vitest";
import { api } from "../../convex/_generated/api";
import { CONFIRMATION_RESEND_LIMIT, type ProviderObservation, newsletterSeasons } from "../../convex/newsletterModel";
import { RATE_LIMITS } from "../../convex/newsletter";
import {
  CLIENT_KEY,
  SECRET,
  TOKEN_HASH,
  type TestBackend,
  eventsFor,
  newBackend,
  signupArgs,
  subscriberByEmail,
} from "./helpers";

afterEach(() => {
  vi.useRealTimers();
});

const contact = (active: boolean, blocked = false, blockReason?: "unsubscribed" | "hard_bounce" | "spam_complaint") => ({
  kind: "contact" as const,
  providerSubscriberId: "42",
  active,
  blocked,
  ...(blockReason ? { blockReason } : {}),
});

async function observe(t: TestBackend, observation: ProviderObservation, email = "person@example.com") {
  return t.mutation(api.newsletter.applyProviderObservation, {
    serverSecret: SECRET,
    email,
    provider: "mock",
    observation,
  });
}

async function subscribed(t: TestBackend, email = "person@example.com") {
  await t.mutation(api.newsletter.requestSignup, signupArgs({ email }));
  await observe(t, contact(true), email);
}

describe("server secret", () => {
  it("rejects a missing or wrong secret, and fails closed when the deployment has none", async () => {
    const t = newBackend();
    await expect(t.mutation(api.newsletter.requestSignup, signupArgs({ serverSecret: "wrong" }))).rejects.toThrow(
      /Unauthorized/,
    );

    delete process.env.CONVEX_SERVER_SECRET;
    await expect(t.mutation(api.newsletter.requestSignup, signupArgs())).rejects.toThrow(/Unauthorized/);

    process.env.CONVEX_SERVER_SECRET = "short";
    await expect(t.mutation(api.newsletter.requestSignup, signupArgs({ serverSecret: "short" }))).rejects.toThrow(
      /Unauthorized/,
    );
  });

  it("protects every newsletter function", async () => {
    const t = newBackend();
    const bad = { serverSecret: "x".repeat(40) };
    const calls = [
      () => t.query(api.newsletter.preferencesByToken, { ...bad, tokenHash: TOKEN_HASH }),
      () => t.query(api.newsletter.pendingProviderWork, bad),
      () => t.mutation(api.newsletter.applyProviderObservation, { ...bad, email: "a@b.co", provider: "mock", observation: { kind: "not-found" } }),
      () => t.mutation(api.newsletter.recordConfirmationRequest, { ...bad, subscriberId: "sub_x", provider: "mock", delivered: true }),
      () => t.mutation(api.newsletter.recordProviderUnsubscribed, { ...bad, subscriberId: "sub_x" }),
      () => t.mutation(api.newsletter.rotatePreferenceToken, { ...bad, subscriberId: "sub_x", preferenceTokenHash: TOKEN_HASH }),
      () => t.mutation(api.newsletter.updateSeasonByToken, { ...bad, clientKey: CLIENT_KEY, tokenHash: TOKEN_HASH, season: "unknown" }),
      () => t.mutation(api.newsletter.unsubscribeByToken, { ...bad, clientKey: CLIENT_KEY, tokenHash: TOKEN_HASH }),
      () => t.mutation(api.newsletter.linkAppAccount, { ...bad, email: "a@b.co", appAccountId: "acct", emailVerified: true }),
    ];
    for (const call of calls) await expect(call()).rejects.toThrow(/Unauthorized/);
  });
});

describe("signup", () => {
  it.each([...newsletterSeasons, "unknown" as const])("accepts season %s and records consent", async (season) => {
    const t = newBackend();
    const result = await t.mutation(api.newsletter.requestSignup, signupArgs({ season }));
    expect(result).toMatchObject({ outcome: "accepted", send: { email: "person@example.com", season } });

    const subscriber = await subscriberByEmail(t, "person@example.com");
    expect(subscriber).toMatchObject({
      season,
      status: "pending",
      consentPurpose: "newsletter",
      consentSource: "newsletter-page",
      providerConfirmationPending: true,
    });
    expect(subscriber!.subscriberId).toMatch(/^sub_[0-9a-f-]{36}$/);
    expect(subscriber!.consentConfirmedAt).toBeUndefined();

    const events = await eventsFor(t, subscriber!.subscriberId);
    expect(events).toEqual([
      expect.objectContaining({ type: "consent_requested", purpose: "newsletter", source: "newsletter-page", season }),
    ]);
  });

  it("rejects an invalid season, missing consent, unknown source, stale consent wording and bad email", async () => {
    const t = newBackend();
    await expect(
      t.mutation(api.newsletter.requestSignup, { ...signupArgs(), season: "autumn" as never }),
    ).rejects.toThrow();
    await expect(t.mutation(api.newsletter.requestSignup, { ...signupArgs(), consent: false as never })).rejects.toThrow();
    await expect(t.mutation(api.newsletter.requestSignup, signupArgs({ source: "waitlist" }))).rejects.toThrow(/source/);
    await expect(t.mutation(api.newsletter.requestSignup, signupArgs({ consentTextVersion: "old" }))).rejects.toThrow(
      /consent wording/,
    );
    await expect(t.mutation(api.newsletter.requestSignup, signupArgs({ email: "not-an-email" }))).rejects.toThrow(/email/);
    expect(await t.run((ctx) => ctx.db.query("subscribers").collect())).toEqual([]);
  });

  it("normalises the address so case and spaces don't create duplicates", async () => {
    const t = newBackend();
    await t.mutation(api.newsletter.requestSignup, signupArgs({ email: "  Person@Example.COM " }));
    await t.mutation(api.newsletter.requestSignup, signupArgs({ email: "person@example.com" }));
    expect(await t.run((ctx) => ctx.db.query("subscribers").collect())).toHaveLength(1);
  });

  it("re-sends confirmation for a pending signup, up to the per-address limit", async () => {
    const t = newBackend();
    const results = [];
    for (let index = 0; index < CONFIRMATION_RESEND_LIMIT.max + 1; index += 1) {
      results.push(await t.mutation(api.newsletter.requestSignup, signupArgs({ clientKey: String(index).padStart(64, "c") })));
    }
    expect(results.slice(0, CONFIRMATION_RESEND_LIMIT.max).every((result) => result.outcome === "accepted" && result.send)).toBe(true);
    expect(results.at(-1)).toEqual({ outcome: "accepted", send: null });
  });

  it("never changes a confirmed subscriber's season or status, and gives the same answer", async () => {
    const t = newBackend();
    await subscribed(t);
    const result = await t.mutation(api.newsletter.requestSignup, signupArgs({ season: "deep-winter" }));
    expect(result).toEqual({ outcome: "accepted", send: null });
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "subscribed", season: "soft-autumn" });
  });

  it("ignores signups for suppressed addresses", async () => {
    const t = newBackend();
    await subscribed(t);
    await observe(t, contact(false, true, "spam_complaint"));
    const result = await t.mutation(api.newsletter.requestSignup, signupArgs());
    expect(result).toEqual({ outcome: "accepted", send: null });
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "suppressed", suppressionReason: "spam_complaint" });
  });

  it("lets an unsubscribed person sign up again, but only as pending until they confirm", async () => {
    const t = newBackend();
    await subscribed(t);
    await observe(t, contact(false, true, "unsubscribed"));
    const result = await t.mutation(api.newsletter.requestSignup, signupArgs({ season: "deep-winter" }));
    expect(result.outcome === "accepted" && result.send).toBeTruthy();
    const subscriber = await subscriberByEmail(t, "person@example.com");
    expect(subscriber).toMatchObject({ status: "pending", season: "deep-winter" });
    expect(subscriber).not.toHaveProperty("consentConfirmedAt");
    expect(subscriber).not.toHaveProperty("suppressionReason");
  });

  it("limits signups per client and globally, in Convex (shared by all servers)", async () => {
    const t = newBackend();
    for (let index = 0; index < RATE_LIMITS.signupPerClient.max; index += 1) {
      expect((await t.mutation(api.newsletter.requestSignup, signupArgs({ email: `p${index}@example.com` }))).outcome).toBe("accepted");
    }
    expect((await t.mutation(api.newsletter.requestSignup, signupArgs({ email: "next@example.com" }))).outcome).toBe("rate-limited");
    expect(await subscriberByEmail(t, "next@example.com")).toBeNull();
    // Another client is unaffected.
    expect((await t.mutation(api.newsletter.requestSignup, signupArgs({ email: "next@example.com", clientKey: "d".repeat(64) }))).outcome).toBe("accepted");

    await t.run(async (ctx) => {
      const global = await ctx.db.query("rateLimits").withIndex("by_key", (q) => q.eq("key", "signup:global")).unique();
      await ctx.db.patch(global!._id, { count: RATE_LIMITS.signupGlobal.max });
    });
    expect((await t.mutation(api.newsletter.requestSignup, signupArgs({ email: "x@example.com", clientKey: "e".repeat(64) }))).outcome).toBe("rate-limited");
  });

  it("resets a client's window after it expires", async () => {
    vi.useFakeTimers();
    const t = newBackend();
    for (let index = 0; index < RATE_LIMITS.signupPerClient.max; index += 1) {
      await t.mutation(api.newsletter.requestSignup, signupArgs({ email: `p${index}@example.com` }));
    }
    expect((await t.mutation(api.newsletter.requestSignup, signupArgs({ email: "late@example.com" }))).outcome).toBe("rate-limited");
    vi.advanceTimersByTime(RATE_LIMITS.signupPerClient.windowMs);
    expect((await t.mutation(api.newsletter.requestSignup, signupArgs({ email: "late@example.com" }))).outcome).toBe("accepted");
  });

  it("never touches the shopping-update waitlist", async () => {
    const t = newBackend();
    await t.run((ctx) => ctx.db.insert("waitlist", { email: "person@example.com", source: "footer" }));
    await subscribed(t);
    const waitlist = await t.run((ctx) => ctx.db.query("waitlist").collect());
    expect(waitlist).toEqual([expect.objectContaining({ email: "person@example.com", source: "footer" })]);
  });
});

describe("provider state (opt-outs always win)", () => {
  it("confirms a pending signup only when the provider shows the contact active", async () => {
    const t = newBackend();
    await t.mutation(api.newsletter.requestSignup, signupArgs());
    expect((await observe(t, { kind: "not-found" })).change).toBe("none");
    expect((await observe(t, contact(false))).change).toBe("none");
    expect((await observe(t, contact(true))).change).toBe("confirm");

    const subscriber = await subscriberByEmail(t, "person@example.com");
    expect(subscriber).toMatchObject({ status: "subscribed", providerSubscriberId: "42" });
    expect(subscriber).not.toHaveProperty("providerConfirmationPending");
    expect(subscriber!.consentConfirmedAt).toBeTypeOf("number");
    expect((await eventsFor(t, subscriber!.subscriberId)).map((event) => event.type)).toEqual([
      "consent_requested",
      "consent_confirmed",
    ]);
  });

  it("records a provider unsubscribe, and a later 'active' state never resubscribes", async () => {
    const t = newBackend();
    await subscribed(t);
    expect((await observe(t, contact(false, true, "unsubscribed"))).change).toBe("unsubscribe");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "unsubscribed", suppressionReason: "unsubscribed" });

    // Stale or manual re-activation in the provider: push the opt-out back.
    expect((await observe(t, contact(true))).change).toBe("push-unsubscribe");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({
      status: "unsubscribed",
      providerUnsubscribePending: true,
    });
  });

  it("suppresses on hard bounce or spam complaint, permanently", async () => {
    const t = newBackend();
    await subscribed(t);
    expect((await observe(t, contact(false, true, "hard_bounce"))).change).toBe("suppress");
    expect((await observe(t, contact(true))).change).toBe("none");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "suppressed", suppressionReason: "hard_bounce" });
  });

  it("treats removal from the provider as an opt-out", async () => {
    const t = newBackend();
    await subscribed(t);
    expect((await observe(t, { kind: "not-found" })).change).toBe("unsubscribe");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "unsubscribed", suppressionReason: "provider_removed" });
  });

  it("keeps a pending re-signup pending while the provider still shows the old opt-out", async () => {
    const t = newBackend();
    await subscribed(t);
    await observe(t, contact(false, true, "unsubscribed"));
    await t.mutation(api.newsletter.requestSignup, signupArgs());
    expect((await observe(t, contact(false, true))).change).toBe("none");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "pending" });
    expect((await observe(t, contact(true))).change).toBe("confirm");
  });

  it("ignores addresses Look Palette doesn't know (the provider never creates subscribers)", async () => {
    const t = newBackend();
    expect((await observe(t, contact(true), "stranger@example.com")).change).toBe("unknown");
    expect(await t.run((ctx) => ctx.db.query("subscribers").collect())).toEqual([]);
  });
});

describe("preferences by token", () => {
  it("shows a masked address, updates the season and syncs only confirmed subscribers", async () => {
    const t = newBackend();
    await t.mutation(api.newsletter.requestSignup, signupArgs());
    expect(await t.query(api.newsletter.preferencesByToken, { serverSecret: SECRET, tokenHash: TOKEN_HASH })).toEqual({
      maskedEmail: "p•••••@example.com",
      season: "soft-autumn",
      status: "pending",
    });

    const pending = await t.mutation(api.newsletter.updateSeasonByToken, {
      serverSecret: SECRET, clientKey: CLIENT_KEY, tokenHash: TOKEN_HASH, season: "unknown",
    });
    expect(pending).toMatchObject({ outcome: "updated", sync: null });

    await observe(t, contact(true));
    const confirmed = await t.mutation(api.newsletter.updateSeasonByToken, {
      serverSecret: SECRET, clientKey: CLIENT_KEY, tokenHash: TOKEN_HASH, season: "clear-winter",
    });
    expect(confirmed).toMatchObject({ outcome: "updated", status: "subscribed", sync: { email: "person@example.com", season: "clear-winter" } });

    const subscriber = await subscriberByEmail(t, "person@example.com");
    const seasonEvents = (await eventsFor(t, subscriber!.subscriberId)).filter((event) => event.type === "season_updated");
    expect(seasonEvents.map((event) => event.season)).toEqual(["unknown", "clear-winter"]);
  });

  it("unsubscribes locally first and flags the provider push", async () => {
    const t = newBackend();
    await subscribed(t);
    const result = await t.mutation(api.newsletter.unsubscribeByToken, { serverSecret: SECRET, clientKey: CLIENT_KEY, tokenHash: TOKEN_HASH });
    expect(result).toMatchObject({ outcome: "unsubscribed", push: { email: "person@example.com" } });
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "unsubscribed", providerUnsubscribePending: true });

    // An unsubscribed person cannot change preferences back into the list.
    expect(
      (await t.mutation(api.newsletter.updateSeasonByToken, { serverSecret: SECRET, clientKey: CLIENT_KEY, tokenHash: TOKEN_HASH, season: "deep-winter" })).outcome,
    ).toBe("not-found");
  });

  it("answers not-found for an unknown token", async () => {
    const t = newBackend();
    expect(await t.query(api.newsletter.preferencesByToken, { serverSecret: SECRET, tokenHash: "f".repeat(64) })).toBeNull();
    await expect(t.query(api.newsletter.preferencesByToken, { serverSecret: SECRET, tokenHash: "short" })).rejects.toThrow();
  });
});

describe("future app accounts", () => {
  const link = (t: TestBackend, email: string, appAccountId: string) =>
    t.mutation(api.newsletter.linkAppAccount, { serverSecret: SECRET, email, appAccountId, emailVerified: true });

  it("links a verified account without subscribing anyone or changing status", async () => {
    const t = newBackend();
    expect(await link(t, "nobody@example.com", "acct_1")).toEqual({ outcome: "no-subscriber" });
    expect(await t.run((ctx) => ctx.db.query("subscribers").collect())).toEqual([]);

    await t.mutation(api.newsletter.requestSignup, signupArgs());
    expect((await link(t, "person@example.com", "acct_1")).outcome).toBe("linked");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "pending", appAccountId: "acct_1" });
    expect((await link(t, "person@example.com", "acct_1")).outcome).toBe("already-linked");
    expect((await link(t, "person@example.com", "acct_2")).outcome).toBe("conflict");

    await t.mutation(api.newsletter.requestSignup, signupArgs({ email: "other@example.com", clientKey: "9".repeat(64) }));
    expect((await link(t, "other@example.com", "acct_1")).outcome).toBe("conflict");
  });

  it("requires the caller to attest the email was verified", async () => {
    const t = newBackend();
    await expect(
      t.mutation(api.newsletter.linkAppAccount, { serverSecret: SECRET, email: "a@b.co", appAccountId: "x", emailVerified: false as never }),
    ).rejects.toThrow();
  });
});
