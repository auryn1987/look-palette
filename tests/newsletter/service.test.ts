// @vitest-environment edge-runtime
import { beforeEach, describe, expect, it, vi } from "vitest";
import { NEWSLETTER_CONSENT } from "../../convex/newsletterModel";
import { rateLimitSubject } from "@/lib/client-ip";
import { sha256Hex } from "@/lib/newsletter/security";
import {
  handleWebhookEvents,
  managePreferences,
  parseBrevoWebhook,
  reconcileAddress,
  retryPendingProviderWork,
  signUp,
} from "@/lib/newsletter/service";
import { newBackend, serviceDeps, subscriberByEmail } from "./helpers";

const input = {
  email: "person@example.com",
  season: "light-summer" as const,
  source: "palette-guide",
  consentTextVersion: NEWSLETTER_CONSENT.version,
};

type Deps = ReturnType<typeof serviceDeps>["deps"];

/** Retries confirmations requested a moment ago (in production they wait 2 minutes). */
const noGrace = { confirmationGraceMs: 0 };

/** Signs up and runs the deferred provider call, as `after()` would. */
async function signUpNow(deps: Deps, ip = "203.0.113.1") {
  const result = await signUp(deps, input, ip);
  if (result.kind === "accepted") await result.followUp?.();
  return result.kind;
}

beforeEach(() => {
  vi.spyOn(console, "info").mockImplementation(() => {});
});

function quietErrors() {
  return vi.spyOn(console, "error").mockImplementation(() => {});
}

describe("newsletter service, end to end with the mock provider", () => {
  it("signup → confirmation → token issued → season change → unsubscribe", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);

    expect(await signUpNow(deps)).toBe("accepted");
    const contact = provider.contacts.get("person@example.com")!;
    expect(contact.sentNonce).toBe((await subscriberByEmail(t, "person@example.com"))!.confirmationNonce);
    // Nothing is issued before the person confirms.
    expect(contact.attributes).toEqual({});
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "pending", provider: "mock" });

    provider.confirm("person@example.com");
    expect(await reconcileAddress(deps, "person@example.com")).toBe("confirm");

    // After confirmation: token (hash stored, plaintext only at the provider) and consent marker.
    const attributes = provider.contacts.get("person@example.com")!.attributes;
    expect(attributes).toMatchObject({ consent: "confirmed", season: "light-summer" });
    const token = attributes.preferenceToken!;
    const stored = await subscriberByEmail(t, "person@example.com");
    expect(stored!.preferenceTokenHash).toBe(await sha256Hex(token));
    expect(JSON.stringify(stored)).not.toContain(token);
    expect(stored).not.toHaveProperty("providerAttributesPending");

    const changed = await managePreferences(deps, token, { action: "update-season", season: "cool-winter" }, "203.0.113.1");
    expect(changed).toEqual({ kind: "ok", season: "cool-winter", status: "subscribed" });
    expect(provider.contacts.get("person@example.com")!.season).toBe("cool-winter");

    expect(await managePreferences(deps, token, { action: "unsubscribe" }, "203.0.113.1")).toEqual({
      kind: "ok",
      status: "unsubscribed",
    });
    expect(provider.contacts.get("person@example.com")!.blocked).toBe(true);
    const after = await subscriberByEmail(t, "person@example.com");
    expect(after).toMatchObject({ status: "unsubscribed" });
    expect(after).not.toHaveProperty("providerUnsubscribePending");
  });

  it("defers the provider call: nothing is requested until the follow-up runs", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    const result = await signUp(deps, input, "203.0.113.1");
    expect(result.kind === "accepted" && typeof result.followUp).toBe("function");
    expect(provider.contacts.size).toBe(0);
    if (result.kind === "accepted") await result.followUp!();
    expect(provider.contacts.size).toBe(1);

    // An already-known subscribed address has no follow-up at all.
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    const again = await signUp(deps, input, "203.0.113.2");
    expect(again).toEqual({ kind: "accepted" });
  });

  it("answers 'accepted' for new, pending, subscribed and suppressed addresses alike", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    const results = [];

    results.push(await signUpNow(deps, "203.0.113.1"));
    results.push(await signUpNow(deps, "203.0.113.2"));
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    results.push(await signUpNow(deps, "203.0.113.3"));
    provider.block("person@example.com");
    await reconcileAddress(deps, "person@example.com", "spam_complaint");
    results.push(await signUpNow(deps, "203.0.113.4"));

    expect(new Set(results)).toEqual(new Set(["accepted"]));
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "suppressed" });
  });

  it("does not treat a contact added to the list by hand as a confirmation", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    provider.addManually("person@example.com");
    expect(await reconcileAddress(deps, "person@example.com")).toBe("none");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "pending" });
    expect(provider.contacts.get("person@example.com")!.attributes).toEqual({});
  });

  it("keeps a signup when the provider is down, and retries the confirmation later", async () => {
    const errors = quietErrors();
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);

    provider.setFailing(true);
    expect(await signUpNow(deps)).toBe("accepted");
    expect(errors).toHaveBeenCalled();
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "pending", providerConfirmationPending: true });
    expect(provider.contacts.size).toBe(0);

    provider.setFailing(false);
    expect(await retryPendingProviderWork(deps, 0, noGrace)).toMatchObject({ confirmations: 1, failures: 0 });
    expect(provider.contacts.get("person@example.com")!.sentNonce).toBe(
      (await subscriberByEmail(t, "person@example.com"))!.confirmationNonce,
    );
    expect(await subscriberByEmail(t, "person@example.com")).not.toHaveProperty("providerConfirmationPending");
  });

  it("re-issues the token when the post-confirmation sync failed", async () => {
    quietErrors();
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    provider.confirm("person@example.com");
    provider.updateAttributes = async () => {
      throw new Error("down");
    };
    // The confirmation itself is recorded; the attribute sync is pending.
    expect(await reconcileAddress(deps, "person@example.com")).toBe("confirm");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "subscribed", providerAttributesPending: true });

    const fresh = serviceDeps(t);
    fresh.provider.contacts.set("person@example.com", { ...provider.contacts.get("person@example.com")! });
    expect(await retryPendingProviderWork(fresh.deps, 0)).toMatchObject({ attributes: 1, failures: 0 });
    const token = fresh.provider.contacts.get("person@example.com")!.attributes.preferenceToken!;
    const stored = await subscriberByEmail(t, "person@example.com");
    expect(stored!.preferenceTokenHash).toBe(await sha256Hex(token));
    expect(stored).not.toHaveProperty("providerAttributesPending");
  });

  it("records an opt-out even when the provider is down, then pushes it on retry", async () => {
    quietErrors();
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    const token = provider.contacts.get("person@example.com")!.attributes.preferenceToken!;

    provider.setFailing(true);
    expect(await managePreferences(deps, token, { action: "unsubscribe" }, "203.0.113.1")).toEqual({
      kind: "ok",
      status: "unsubscribed",
    });
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "unsubscribed", providerUnsubscribePending: true });

    provider.setFailing(false);
    expect(await retryPendingProviderWork(deps, 0)).toMatchObject({ unsubscribes: 1, failures: 0 });
    expect(provider.contacts.get("person@example.com")!.blocked).toBe(true);
    expect(await subscriberByEmail(t, "person@example.com")).not.toHaveProperty("providerUnsubscribePending");
  });

  it("re-blocks a contact the provider shows active after an opt-out", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    provider.block("person@example.com");
    await reconcileAddress(deps, "person@example.com", "unsubscribed");

    // Someone re-activates the contact in the provider dashboard.
    provider.contacts.get("person@example.com")!.blocked = false;
    expect(await reconcileAddress(deps, "person@example.com")).toBe("push-unsubscribe");
    expect(provider.contacts.get("person@example.com")!.blocked).toBe(true);
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "unsubscribed" });
  });

  it("withdraws the consent marker on every opt-out, so a re-activation alone never makes a contact eligible", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    // Campaign eligibility at the provider: not blocked, on the list, LP_CONSENT=confirmed.
    const eligible = () => {
      const contact = provider.contacts.get("person@example.com")!;
      return contact.listed && !contact.blocked && contact.attributes.consent === "confirmed" && !contact.consentWithdrawn;
    };
    await signUpNow(deps);
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    expect(eligible()).toBe(true);

    // An opt-out that starts at the provider (its unsubscribe link): consent withdrawn too.
    provider.block("person@example.com");
    expect(await reconcileAddress(deps, "person@example.com", "unsubscribed")).toBe("unsubscribe");
    expect(provider.contacts.get("person@example.com")!.consentWithdrawn).toBe(true);
    expect(await subscriberByEmail(t, "person@example.com")).not.toHaveProperty("providerUnsubscribePending");

    // Unblocked by hand, or an old confirmation link clicked: before any
    // reconciliation runs, the contact is still not eligible.
    provider.contacts.get("person@example.com")!.blocked = false;
    expect(eligible()).toBe(false);
    provider.confirm("person@example.com");
    expect(eligible()).toBe(false);
    // Reconciliation then blocks it again; Look Palette stays unsubscribed.
    expect(await reconcileAddress(deps, "person@example.com")).toBe("push-unsubscribe");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "unsubscribed" });

    // Only a new, nonce-verified double opt-in makes it eligible again.
    expect(await signUpNow(deps)).toBe("accepted");
    expect(eligible()).toBe(false);
    provider.confirm("person@example.com");
    expect(await reconcileAddress(deps, "person@example.com")).toBe("confirm");
    expect(eligible()).toBe(true);
  });

  it("keeps the consent withdrawal queued when the provider is down during an opt-out", async () => {
    quietErrors();
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    provider.block("person@example.com");
    const unsubscribe = provider.unsubscribe;
    provider.unsubscribe = async () => {
      throw new Error("down");
    };
    // The opt-out itself is recorded even though the push failed.
    expect(await reconcileAddress(deps, "person@example.com", "hard_bounce")).toBe("suppress");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({
      status: "suppressed",
      providerUnsubscribePending: true,
    });
    provider.unsubscribe = unsubscribe;
    expect(await retryPendingProviderWork(deps, 0)).toMatchObject({ unsubscribes: 1, failures: 0 });
    expect(provider.contacts.get("person@example.com")!.consentWithdrawn).toBe(true);
    expect(await subscriberByEmail(t, "person@example.com")).not.toHaveProperty("providerUnsubscribePending");
  });

  it("blocks a suppressed contact again when it is re-activated in the provider (found on staging)", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    provider.block("person@example.com");
    await reconcileAddress(deps, "person@example.com", "hard_bounce");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "suppressed" });

    provider.contacts.get("person@example.com")!.blocked = false; // unblocked by hand, no webhook
    expect(await retryPendingProviderWork(deps)).toMatchObject({ swept: 1, failures: 0 });
    expect(provider.contacts.get("person@example.com")!.blocked).toBe(true);
    const stored = await subscriberByEmail(t, "person@example.com");
    expect(stored).toMatchObject({ status: "suppressed", suppressionReason: "hard_bounce" });
    expect(stored).not.toHaveProperty("providerUnsubscribePending");
  });

  it("the sweep catches an opt-out whose webhook never arrived", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    provider.block("person@example.com"); // no webhook
    expect(await retryPendingProviderWork(deps)).toMatchObject({ swept: 1, failures: 0 });
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "unsubscribed" });
  });

  it("webhooks only trigger a read of the provider's state, and only for known addresses", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    const lookups = vi.spyOn(provider, "getContact");

    // Unknown addresses cost no provider call.
    expect(await handleWebhookEvents(deps, parseBrevoWebhook({ event: "unsubscribe", email: "stranger@example.com" }))).toBe(0);
    expect(lookups).not.toHaveBeenCalled();

    // A forged "list addition" for an address that never confirmed changes nothing.
    await handleWebhookEvents(deps, parseBrevoWebhook({ event: "list_addition", email: "person@example.com" }));
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "pending" });

    provider.confirm("person@example.com");
    await handleWebhookEvents(deps, parseBrevoWebhook([{ event: "list_addition", email: "Person@Example.com" }]));
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "subscribed" });

    // A forged "unsubscribe" for a contact who is still active changes nothing either.
    await handleWebhookEvents(deps, parseBrevoWebhook({ event: "unsubscribe", email: "person@example.com" }));
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "subscribed" });

    // Replays are harmless.
    provider.block("person@example.com");
    const events = parseBrevoWebhook({ event: "hard_bounce", email: "person@example.com" });
    await handleWebhookEvents(deps, events);
    await handleWebhookEvents(deps, events);
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "suppressed", suppressionReason: "hard_bounce" });
  });

  it("rate-limits preference changes per client", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    const token = provider.contacts.get("person@example.com")!.attributes.preferenceToken!;
    let last;
    for (let index = 0; index < 21; index += 1) {
      last = await managePreferences(deps, token, { action: "update-season", season: "unknown" }, "198.51.100.7");
    }
    expect(last).toEqual({ kind: "rate-limited" });
  });

  it("rate-limits IPv6 clients by /64, so rotating addresses in one network doesn't help", async () => {
    const t = newBackend();
    const { deps } = serviceDeps(t);
    const statuses = [];
    for (let index = 0; index < 6; index += 1) {
      const result = await signUp(deps, { ...input, email: `p${index}@example.com` }, `2001:db8:1:2::${index + 1}`);
      statuses.push(result.kind);
    }
    expect(statuses).toEqual(["accepted", "accepted", "accepted", "accepted", "accepted", "rate-limited"]);
  });
});

describe("staging on the shared Brevo account (authorised test recipients)", () => {
  function restricted(t: ReturnType<typeof newBackend>) {
    const { deps, provider } = serviceDeps(t);
    return { deps: { ...deps, testRecipients: new Set(["owner+lp1@example.com"]) }, provider };
  }

  it("refuses other addresses before writing anything", async () => {
    const t = newBackend();
    const { deps } = restricted(t);
    expect(await signUp(deps, { ...input, email: "real.person@example.com" }, "203.0.113.1")).toEqual({
      kind: "not-a-test-recipient",
    });
    expect(await t.run((ctx) => ctx.db.query("subscribers").collect())).toEqual([]);
    expect(await t.run((ctx) => ctx.db.query("rateLimits").collect())).toEqual([]);
  });

  it("never looks up production contacts reported by the shared webhook", async () => {
    const t = newBackend();
    const { deps, provider } = restricted(t);
    const lookups = vi.spyOn(provider, "getContact");
    expect(await handleWebhookEvents(deps, parseBrevoWebhook({ event: "unsubscribe", email: "real.person@example.com" }))).toBe(0);
    expect(lookups).not.toHaveBeenCalled();
  });

  it("runs the whole flow for an authorised address", async () => {
    const t = newBackend();
    const { deps, provider } = restricted(t);
    const result = await signUp(deps, { ...input, email: "Owner+LP1@example.com" }, "203.0.113.1");
    if (result.kind === "accepted") await result.followUp?.();
    provider.confirm("owner+lp1@example.com");
    expect(await reconcileAddress(deps, "owner+lp1@example.com")).toBe("confirm");
  });
});

describe("durable retries of the deferred provider call", () => {
  it("retries a confirmation whose deferred call never ran (the Worker stopped)", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    const result = await signUp(deps, input, "203.0.113.1");
    expect(result.kind === "accepted" && result.followUp).toBeTruthy();
    // followUp deliberately not run.
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ providerConfirmationPending: true });
    // Not yet: the deferred call may still be running, and a retry would send a second email.
    expect(await retryPendingProviderWork(deps, 0)).toMatchObject({ confirmations: 0 });
    expect(await retryPendingProviderWork(deps, 0, noGrace)).toMatchObject({ confirmations: 1, failures: 0 });
    expect(provider.contacts.has("person@example.com")).toBe(true);
  });

  it("stops retrying after 5 failures, and records that it gave up", async () => {
    quietErrors();
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    provider.setFailing(true);
    await signUpNow(deps);
    for (let run = 0; run < 6; run += 1) await retryPendingProviderWork(deps, 0, noGrace);
    const subscriber = await subscriberByEmail(t, "person@example.com");
    expect(subscriber).toMatchObject({ status: "pending", providerConfirmationFailures: 5, providerConfirmationFailed: true });
    expect(subscriber).not.toHaveProperty("providerConfirmationPending");
    expect(await retryPendingProviderWork(deps, 0, noGrace)).toMatchObject({ confirmations: 0 });
  });

  it("records a season change before calling the provider, and retries it", async () => {
    const errors = quietErrors();
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    const token = provider.contacts.get("person@example.com")!.attributes.preferenceToken!;

    provider.setFailing(true);
    expect(await managePreferences(deps, token, { action: "update-season", season: "deep-winter" }, "203.0.113.1")).toMatchObject({
      kind: "ok",
      season: "deep-winter",
    });
    expect(errors).toHaveBeenCalled();
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ season: "deep-winter", providerSeasonPending: true });
    expect(provider.contacts.get("person@example.com")!.season).toBe("light-summer");

    provider.setFailing(false);
    expect(await retryPendingProviderWork(deps, 0)).toMatchObject({ seasons: 1, failures: 0 });
    expect(provider.contacts.get("person@example.com")!.season).toBe("deep-winter");
    expect(await subscriberByEmail(t, "person@example.com")).not.toHaveProperty("providerSeasonPending");
  });

  it("clears the season flag right away when the provider accepts the change", async () => {
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUpNow(deps);
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    const token = provider.contacts.get("person@example.com")!.attributes.preferenceToken!;
    await managePreferences(deps, token, { action: "update-season", season: "clear-spring" }, "203.0.113.1");
    expect(provider.contacts.get("person@example.com")!.season).toBe("clear-spring");
    expect(await subscriberByEmail(t, "person@example.com")).not.toHaveProperty("providerSeasonPending");
  });

  it("never logs an address or a token from a provider error", async () => {
    const errors = quietErrors();
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    provider.requestConfirmation = async () => {
      throw new Error(
        "fetch failed: https://api.brevo.com/v3/contacts/person%40example.com?x=1 person@example.com AbCdEfGhIjKlMnOpQrStUvWxYz0123456789-_abcd",
      );
    };
    await signUpNow(deps);
    const logged = JSON.stringify(errors.mock.calls);
    expect(logged).not.toMatch(/person/);
    expect(logged).not.toMatch(/AbCdEf/);
  });
});

describe("rateLimitSubject", () => {
  it("keeps IPv4 addresses and reduces IPv6 to its /64", () => {
    expect(rateLimitSubject("203.0.113.9")).toBe("203.0.113.9");
    expect(rateLimitSubject("2001:db8:1:2::1")).toBe("2001:db8:1:2::/64");
    expect(rateLimitSubject("2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:1:2::/64");
    expect(rateLimitSubject("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(rateLimitSubject("::1")).toBe("0:0:0:0::/64");
  });
});

describe("parseBrevoWebhook", () => {
  it("keeps relevant events, normalises addresses and ignores the rest", () => {
    expect(
      parseBrevoWebhook([
        { event: "opened", email: "a@example.com" },
        { event: "click", email: "a@example.com" },
        { event: "spam", email: " B@Example.com " },
        { event: "contact_updated", email: "b@example.com" },
        { event: "unsubscribe", email: "not-an-email" },
        { event: "hard_bounce" },
        "junk",
        null,
      ]),
    ).toEqual([{ email: "b@example.com", hint: "spam_complaint" }]);
  });

  it("caps the number of events per request", () => {
    const many = Array.from({ length: 200 }, (_, index) => ({ event: "unsubscribe", email: `p${index}@example.com` }));
    expect(parseBrevoWebhook(many)).toHaveLength(50);
  });
});
