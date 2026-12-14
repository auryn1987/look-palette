// @vitest-environment edge-runtime
import { afterEach, describe, expect, it, vi } from "vitest";
import { ConvexError } from "convex/values";
import { api, internal } from "../../convex/_generated/api";
import { CONFIRMATION_RESEND_LIMIT, NEWSLETTER_DISABLED, type ProviderObservation, newsletterSeasons } from "../../convex/newsletterModel";
import { CONFIRMATION_RETRY_GRACE_MS, RATE_LIMITS } from "../../convex/newsletter";
import { RATE_LIMIT_RETENTION_MS } from "../../convex/rateLimits";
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

type Reason = "unsubscribed" | "hard_bounce" | "spam_complaint";

const contact = (
  active: boolean,
  { blocked = false, blockReason, nonce }: { blocked?: boolean; blockReason?: Reason; nonce?: string } = {},
): ProviderObservation => ({
  kind: "contact",
  providerSubscriberId: "42",
  active,
  blocked,
  ...(blockReason ? { blockReason } : {}),
  ...(nonce ? { confirmationNonce: nonce } : {}),
});

async function ticket(t: TestBackend, email = "person@example.com") {
  const found = await t.query(api.newsletter.providerReadTicket, { serverSecret: SECRET, email });
  return found?.statusVersion ?? 0;
}

/** Takes a read ticket (unless given an older one) and applies the observation. */
async function observe(
  t: TestBackend,
  observation: ProviderObservation,
  email = "person@example.com",
  statusVersion?: number,
) {
  return t.mutation(api.newsletter.applyProviderObservation, {
    serverSecret: SECRET,
    email,
    provider: "mock",
    statusVersion: statusVersion ?? (await ticket(t, email)),
    observation,
  });
}

async function nonceOf(t: TestBackend, email = "person@example.com") {
  return (await subscriberByEmail(t, email))!.confirmationNonce!;
}

/** Signs up and confirms through the double opt-in (the provider shows our nonce). */
async function subscribed(t: TestBackend, email = "person@example.com") {
  await t.mutation(api.newsletter.requestSignup, signupArgs({ email }));
  await observe(t, contact(true, { nonce: await nonceOf(t, email) }), email);
}

async function withToken(t: TestBackend, email = "person@example.com") {
  const subscriber = await subscriberByEmail(t, email);
  return t.mutation(api.newsletter.issuePreferenceToken, {
    serverSecret: SECRET,
    subscriberId: subscriber!.subscriberId,
    preferenceTokenHash: TOKEN_HASH,
  });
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

  it("protects every public newsletter function", async () => {
    const t = newBackend();
    for (const call of everyFunction(t, "x".repeat(40))) await expect(call()).rejects.toThrow(/Unauthorized/);
  });

  it("accepts CONVEX_SERVER_SECRET_PREVIOUS during a rotation", async () => {
    const t = newBackend();
    process.env.CONVEX_SERVER_SECRET = "n".repeat(40);
    process.env.CONVEX_SERVER_SECRET_PREVIOUS = SECRET;
    expect((await t.mutation(api.newsletter.requestSignup, signupArgs())).outcome).toBe("accepted");
    delete process.env.CONVEX_SERVER_SECRET_PREVIOUS;
    await expect(t.mutation(api.newsletter.requestSignup, signupArgs())).rejects.toThrow(/Unauthorized/);
  });
});

describe("NEWSLETTER_BACKEND_ENABLED gate", () => {
  it.each([undefined, "", "1", "false", "TRUE"])("with %s, the right secret opens no newsletter function and nothing is written", async (value) => {
    const t = newBackend();
    if (value === undefined) delete process.env.NEWSLETTER_BACKEND_ENABLED;
    else process.env.NEWSLETTER_BACKEND_ENABLED = value;

    const calls = everyFunction(t, SECRET);
    expect(calls).toHaveLength(13);
    for (const call of calls) {
      await expect(call()).rejects.toSatisfy(
        (error: unknown) => error instanceof ConvexError && (error.data as { code?: string }).code === NEWSLETTER_DISABLED,
      );
    }
    const tables = ["subscribers", "subscriberEvents", "rateLimits"] as const;
    for (const table of tables) expect(await t.run((ctx) => ctx.db.query(table).collect())).toEqual([]);
  });

  it("still checks the secret first", async () => {
    const t = newBackend();
    delete process.env.NEWSLETTER_BACKEND_ENABLED;
    await expect(t.mutation(api.newsletter.requestSignup, signupArgs({ serverSecret: "wrong" }))).rejects.toThrow(/Unauthorized/);
  });
});

/** One call to each of the 13 public newsletter functions, with this secret. */
function everyFunction(t: TestBackend, serverSecret: string) {
  const bad = { serverSecret };
  return [
      () => t.mutation(api.newsletter.requestSignup, signupArgs({ serverSecret })),
      () => t.query(api.newsletter.preferencesByToken, { ...bad, tokenHash: TOKEN_HASH }),
      () => t.query(api.newsletter.pendingProviderWork, bad),
      () => t.query(api.newsletter.providerReadTicket, { ...bad, email: "a@b.co" }),
      () =>
        t.mutation(api.newsletter.applyProviderObservation, {
          ...bad,
          email: "a@b.co",
          provider: "mock",
          statusVersion: 0,
          observation: { kind: "not-found" },
        }),
      () => t.mutation(api.newsletter.recordConfirmationRequest, { ...bad, subscriberId: "sub_x", provider: "mock", delivered: true }),
      () => t.mutation(api.newsletter.recordProviderUnsubscribed, { ...bad, subscriberId: "sub_x" }),
      () => t.mutation(api.newsletter.issuePreferenceToken, { ...bad, subscriberId: "sub_x", preferenceTokenHash: TOKEN_HASH }),
      () => t.mutation(api.newsletter.recordAttributesSynced, { ...bad, subscriberId: "sub_x", preferenceTokenHash: TOKEN_HASH }),
      () => t.mutation(api.newsletter.updateSeasonByToken, { ...bad, clientKey: CLIENT_KEY, tokenHash: TOKEN_HASH, season: "unknown" }),
      () => t.mutation(api.newsletter.unsubscribeByToken, { ...bad, clientKey: CLIENT_KEY, tokenHash: TOKEN_HASH }),
      () => t.mutation(api.newsletter.linkAppAccount, { ...bad, email: "a@b.co", appAccountId: "acct", emailVerified: true }),
      () => t.mutation(api.newsletter.recordSeasonSynced, { ...bad, subscriberId: "sub_x", season: "unknown" }),
  ];
}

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
    expect(subscriber!.confirmationNonce).toMatch(/^[0-9a-f-]{36}$/);
    expect(result.outcome === "accepted" && result.send?.confirmationNonce).toBe(subscriber!.confirmationNonce);
    // No preferences token before confirmation.
    expect(subscriber).not.toHaveProperty("preferenceTokenHash");
    expect(subscriber).not.toHaveProperty("consentConfirmedAt");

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

  it("re-sends with the same nonce, at most 3 confirmation emails per address per day", async () => {
    vi.useFakeTimers();
    const t = newBackend();
    const results = [];
    for (let index = 0; index < CONFIRMATION_RESEND_LIMIT.max + 1; index += 1) {
      results.push(await t.mutation(api.newsletter.requestSignup, signupArgs({ clientKey: String(index).padStart(64, "c") })));
      vi.advanceTimersByTime(60 * 60 * 1000);
    }
    const sends = results.slice(0, CONFIRMATION_RESEND_LIMIT.max).map((result) => result.outcome === "accepted" && result.send);
    expect(new Set(sends.map((send) => send && send.confirmationNonce)).size).toBe(1);
    expect(results.at(-1)).toEqual({ outcome: "accepted", send: null });

    vi.advanceTimersByTime(CONFIRMATION_RESEND_LIMIT.windowMs);
    const later = await t.mutation(api.newsletter.requestSignup, signupArgs({ clientKey: "f".repeat(64) }));
    expect(later.outcome === "accepted" && later.send).toBeTruthy();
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
    await observe(t, contact(false, { blocked: true, blockReason: "spam_complaint" }));
    const result = await t.mutation(api.newsletter.requestSignup, signupArgs());
    expect(result).toEqual({ outcome: "accepted", send: null });
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "suppressed", suppressionReason: "spam_complaint" });
  });

  it("lets an unsubscribed person sign up again with a new nonce and no old preferences token", async () => {
    const t = newBackend();
    await subscribed(t);
    await withToken(t);
    const firstNonce = await nonceOf(t);
    await observe(t, contact(false, { blocked: true, blockReason: "unsubscribed" }));

    const result = await t.mutation(api.newsletter.requestSignup, signupArgs({ season: "deep-winter" }));
    expect(result.outcome === "accepted" && result.send).toBeTruthy();
    const subscriber = await subscriberByEmail(t, "person@example.com");
    expect(subscriber).toMatchObject({ status: "pending", season: "deep-winter" });
    expect(subscriber!.confirmationNonce).not.toBe(firstNonce);
    expect(subscriber).not.toHaveProperty("consentConfirmedAt");
    expect(subscriber).not.toHaveProperty("suppressionReason");
    expect(subscriber).not.toHaveProperty("preferenceTokenHash");

    // The earlier confirmation (old nonce still on the contact) doesn't count.
    expect((await observe(t, contact(true, { nonce: firstNonce }))).change).toBe("none");
    expect((await observe(t, contact(true, { nonce: subscriber!.confirmationNonce }))).change).toBe("confirm");
  });

  it("limits signups per client and globally, in Convex (shared by all servers)", async () => {
    const t = newBackend();
    for (let index = 0; index < RATE_LIMITS.signupPerClient.max; index += 1) {
      expect((await t.mutation(api.newsletter.requestSignup, signupArgs({ email: `p${index}@example.com` }))).outcome).toBe("accepted");
    }
    expect((await t.mutation(api.newsletter.requestSignup, signupArgs({ email: "next@example.com" }))).outcome).toBe("rate-limited");
    expect(await subscriberByEmail(t, "next@example.com")).toBeNull();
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

  it("deletes rate-limit rows (hashed client keys) once their window is over", async () => {
    vi.useFakeTimers();
    const t = newBackend();
    await t.mutation(api.newsletter.requestSignup, signupArgs());
    expect(await t.run((ctx) => ctx.db.query("rateLimits").collect())).toHaveLength(2);

    expect(await t.mutation(internal.rateLimits.purgeExpired, {})).toBe(0);
    vi.advanceTimersByTime(RATE_LIMIT_RETENTION_MS + 1);
    expect(await t.mutation(internal.rateLimits.purgeExpired, {})).toBe(2);
    expect(await t.run((ctx) => ctx.db.query("rateLimits").collect())).toEqual([]);
  });

  it("never touches the shopping-update waitlist", async () => {
    const t = newBackend();
    await t.run((ctx) => ctx.db.insert("waitlist", { email: "person@example.com", source: "footer" }));
    await subscribed(t);
    const waitlist = await t.run((ctx) => ctx.db.query("waitlist").collect());
    expect(waitlist).toEqual([expect.objectContaining({ email: "person@example.com", source: "footer" })]);
  });
});

describe("double opt-in evidence", () => {
  it("confirms only when the provider shows the nonce from our confirmation email", async () => {
    const t = newBackend();
    await t.mutation(api.newsletter.requestSignup, signupArgs());
    expect((await observe(t, { kind: "not-found" })).change).toBe("none");
    // On the list without our nonce: imported or added by hand. Not consent.
    expect((await observe(t, contact(true))).change).toBe("none");
    expect((await observe(t, contact(true, { nonce: "someone-elses-nonce" }))).change).toBe("none");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "pending" });

    expect((await observe(t, contact(true, { nonce: await nonceOf(t) }))).change).toBe("confirm");
    const subscriber = await subscriberByEmail(t, "person@example.com");
    expect(subscriber).toMatchObject({ status: "subscribed", providerSubscriberId: "42", providerAttributesPending: true });
    expect(subscriber).not.toHaveProperty("providerConfirmationPending");
    expect(subscriber!.consentConfirmedAt).toBeTypeOf("number");
    const events = await eventsFor(t, subscriber!.subscriberId);
    expect(events.map((event) => event.type)).toEqual(["consent_requested", "consent_confirmed"]);
    expect(events[1]).toMatchObject({ evidence: "doi-nonce", source: "provider" });
  });

  it("issues preferences tokens only to confirmed subscribers", async () => {
    const t = newBackend();
    await t.mutation(api.newsletter.requestSignup, signupArgs());
    expect(await withToken(t)).toBeNull();
    await observe(t, contact(true, { nonce: await nonceOf(t) }));
    expect(await withToken(t)).toMatchObject({ email: "person@example.com", season: "soft-autumn" });

    // A sync acknowledgement for an older token doesn't clear the flag.
    const { subscriberId } = (await subscriberByEmail(t, "person@example.com"))!;
    await t.mutation(api.newsletter.recordAttributesSynced, { serverSecret: SECRET, subscriberId, preferenceTokenHash: "c".repeat(64) });
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ providerAttributesPending: true });
    await t.mutation(api.newsletter.recordAttributesSynced, { serverSecret: SECRET, subscriberId, preferenceTokenHash: TOKEN_HASH });
    expect(await subscriberByEmail(t, "person@example.com")).not.toHaveProperty("providerAttributesPending");
  });
});

describe("provider state (opt-outs always win)", () => {
  it("records a provider unsubscribe, and a later 'active' state never resubscribes", async () => {
    const t = newBackend();
    await subscribed(t);
    const nonce = await nonceOf(t);
    expect((await observe(t, contact(false, { blocked: true, blockReason: "unsubscribed" }))).change).toBe("unsubscribe");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "unsubscribed", suppressionReason: "unsubscribed" });

    // Re-activated in the provider (even with the old nonce): push the opt-out back.
    expect((await observe(t, contact(true, { nonce }))).change).toBe("push-unsubscribe");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({
      status: "unsubscribed",
      providerUnsubscribePending: true,
    });
  });

  it("suppresses on hard bounce or spam complaint, permanently", async () => {
    const t = newBackend();
    await subscribed(t);
    expect((await observe(t, contact(false, { blocked: true, blockReason: "hard_bounce" }))).change).toBe("suppress");
    // Re-activated in the provider (by hand, or a re-import): blocked again, still suppressed.
    expect((await observe(t, contact(true, { nonce: await nonceOf(t) }))).change).toBe("push-unsubscribe");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({
      status: "suppressed",
      suppressionReason: "hard_bounce",
      providerUnsubscribePending: true,
    });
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
    await observe(t, contact(false, { blocked: true, blockReason: "unsubscribed" }));
    await t.mutation(api.newsletter.requestSignup, signupArgs());
    expect((await observe(t, contact(false, { blocked: true }))).change).toBe("none");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "pending" });
    expect((await observe(t, contact(true, { nonce: await nonceOf(t) }))).change).toBe("confirm");
  });

  it("skips a read that started before a status change (concurrent or out-of-order processing)", async () => {
    const t = newBackend();
    await t.mutation(api.newsletter.requestSignup, signupArgs());
    // Read A starts, and sees the provider's old opt-out...
    const readA = await ticket(t);
    // ...meanwhile read B sees the confirmation and is applied first.
    await observe(t, contact(true, { nonce: await nonceOf(t) }));
    // Read A must not unsubscribe the person who just confirmed.
    expect((await observe(t, contact(false, { blocked: true, blockReason: "unsubscribed" }), undefined, readA)).change).toBe("stale");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "subscribed" });

    // Same in the other direction: a stale "active" can't undo an opt-out.
    const readC = await ticket(t);
    await observe(t, contact(false, { blocked: true, blockReason: "unsubscribed" }));
    expect((await observe(t, contact(true, { nonce: await nonceOf(t) }), undefined, readC)).change).toBe("stale");
    // The stale read changed nothing; the opt-out's consent withdrawal is still queued.
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({
      status: "unsubscribed",
      providerUnsubscribePending: true,
    });
  });

  it("ignores addresses Look Palette doesn't know (the provider never creates subscribers)", async () => {
    const t = newBackend();
    expect((await observe(t, contact(true), "stranger@example.com")).change).toBe("unknown");
    expect(await t.query(api.newsletter.providerReadTicket, { serverSecret: SECRET, email: "stranger@example.com" })).toBeNull();
    expect(await t.run((ctx) => ctx.db.query("subscribers").collect())).toEqual([]);
  });

  it("lists work for the scheduled job, oldest-checked first, suppressed records included", async () => {
    vi.useFakeTimers();
    const t = newBackend();
    await subscribed(t, "a@example.com");
    vi.advanceTimersByTime(1000);
    await subscribed(t, "b@example.com");
    vi.advanceTimersByTime(1000);
    await t.mutation(api.newsletter.requestSignup, signupArgs({ email: "c@example.com", clientKey: "9".repeat(64) }));
    await subscribed(t, "d@example.com");
    await observe(t, contact(false, { blocked: true, blockReason: "hard_bounce" }), "d@example.com");

    const work = await t.query(api.newsletter.pendingProviderWork, { serverSecret: SECRET, sweep: 10 });
    // d is suppressed but still swept, so a re-activation in the provider is caught.
    expect(work.sweep.map(({ email }) => email)).toEqual(["c@example.com", "a@example.com", "b@example.com", "d@example.com"]);
    // c's confirmation was just requested; its deferred call may still be running.
    expect(work.confirmations).toEqual([]);
    expect(work.attributes).toHaveLength(2);

    vi.advanceTimersByTime(CONFIRMATION_RETRY_GRACE_MS + 1);
    const later = await t.query(api.newsletter.pendingProviderWork, { serverSecret: SECRET });
    expect(later.confirmations.map(({ email }) => email)).toEqual(["c@example.com"]);
  });
});

describe("preferences by token", () => {
  it("shows a masked address, updates the season and returns what to sync", async () => {
    const t = newBackend();
    await subscribed(t);
    await withToken(t);
    expect(await t.query(api.newsletter.preferencesByToken, { serverSecret: SECRET, tokenHash: TOKEN_HASH })).toEqual({
      maskedEmail: "p•••••@example.com",
      season: "soft-autumn",
      status: "subscribed",
    });

    const updated = await t.mutation(api.newsletter.updateSeasonByToken, {
      serverSecret: SECRET, clientKey: CLIENT_KEY, tokenHash: TOKEN_HASH, season: "clear-winter",
    });
    expect(updated).toMatchObject({ outcome: "updated", status: "subscribed", sync: { email: "person@example.com", season: "clear-winter" } });

    const subscriber = await subscriberByEmail(t, "person@example.com");
    const seasonEvents = (await eventsFor(t, subscriber!.subscriberId)).filter((event) => event.type === "season_updated");
    expect(seasonEvents.map((event) => event.season)).toEqual(["clear-winter"]);
  });

  it("unsubscribes locally first and flags the provider push", async () => {
    const t = newBackend();
    await subscribed(t);
    await withToken(t);
    const result = await t.mutation(api.newsletter.unsubscribeByToken, { serverSecret: SECRET, clientKey: CLIENT_KEY, tokenHash: TOKEN_HASH });
    expect(result).toMatchObject({ outcome: "unsubscribed", push: { email: "person@example.com" } });
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "unsubscribed", providerUnsubscribePending: true });

    // An unsubscribed person cannot use the link to change preferences.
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
