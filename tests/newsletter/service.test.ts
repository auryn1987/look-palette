// @vitest-environment edge-runtime
import { describe, expect, it, vi } from "vitest";
import { NEWSLETTER_CONSENT } from "../../convex/newsletterModel";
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

function quietErrors() {
  return vi.spyOn(console, "error").mockImplementation(() => {});
}

describe("newsletter service, end to end with the mock provider", () => {
  it("signup → confirmation → season change → unsubscribe", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);

    expect(await signUp(deps, input, "203.0.113.1")).toEqual({ kind: "accepted" });
    const contact = provider.contacts.get("person@example.com")!;
    expect(contact.season).toBe("light-summer");
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "pending", provider: "mock" });

    // The token sent to the provider (for "manage preferences" links) is stored only as a hash.
    const stored = await subscriberByEmail(t, "person@example.com");
    expect(stored!.preferenceTokenHash).toBe(await sha256Hex(contact.preferenceToken));
    expect(JSON.stringify(stored)).not.toContain(contact.preferenceToken);

    provider.confirm("person@example.com");
    expect(await reconcileAddress(deps, "person@example.com")).toBe("confirm");

    const changed = await managePreferences(
      deps,
      contact.preferenceToken,
      { action: "update-season", season: "cool-winter" },
      "203.0.113.1",
    );
    expect(changed).toEqual({ kind: "ok", season: "cool-winter", status: "subscribed" });
    expect(provider.contacts.get("person@example.com")!.season).toBe("cool-winter");

    expect(await managePreferences(deps, contact.preferenceToken, { action: "unsubscribe" }, "203.0.113.1")).toEqual({
      kind: "ok",
      status: "unsubscribed",
    });
    expect(provider.contacts.get("person@example.com")!.blocked).toBe(true);
    const after = await subscriberByEmail(t, "person@example.com");
    expect(after).toMatchObject({ status: "unsubscribed" });
    expect(after).not.toHaveProperty("providerUnsubscribePending");
  });

  it("answers 'accepted' for new, pending, subscribed and suppressed addresses alike", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    const results = [];

    results.push(await signUp(deps, input, "203.0.113.1"));
    results.push(await signUp(deps, input, "203.0.113.2"));
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    results.push(await signUp(deps, input, "203.0.113.3"));
    provider.block("person@example.com");
    await reconcileAddress(deps, "person@example.com", "spam_complaint");
    results.push(await signUp(deps, input, "203.0.113.4"));

    expect(new Set(results.map((result) => JSON.stringify(result)))).toEqual(new Set(['{"kind":"accepted"}']));
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "suppressed" });
  });

  it("keeps a signup when the provider is down, and retries the confirmation later", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const errors = quietErrors();
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);

    provider.setFailing(true);
    expect(await signUp(deps, input, "203.0.113.1")).toEqual({ kind: "accepted" });
    expect(errors).toHaveBeenCalled();
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "pending", providerConfirmationPending: true });
    expect(provider.contacts.size).toBe(0);

    provider.setFailing(false);
    expect(await retryPendingProviderWork(deps)).toEqual({ unsubscribes: 0, confirmations: 1, failures: 0 });
    expect(provider.contacts.has("person@example.com")).toBe(true);
    expect(await subscriberByEmail(t, "person@example.com")).not.toHaveProperty("providerConfirmationPending");

    // The retried email carries a new token; the stored hash matches it.
    const token = provider.contacts.get("person@example.com")!.preferenceToken;
    expect((await subscriberByEmail(t, "person@example.com"))!.preferenceTokenHash).toBe(await sha256Hex(token));
  });

  it("records an opt-out even when the provider is down, then pushes it on retry", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    quietErrors();
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUp(deps, input, "203.0.113.1");
    provider.confirm("person@example.com");
    await reconcileAddress(deps, "person@example.com");
    const token = provider.contacts.get("person@example.com")!.preferenceToken;

    provider.setFailing(true);
    expect(await managePreferences(deps, token, { action: "unsubscribe" }, "203.0.113.1")).toEqual({
      kind: "ok",
      status: "unsubscribed",
    });
    expect(await subscriberByEmail(t, "person@example.com")).toMatchObject({ status: "unsubscribed", providerUnsubscribePending: true });

    provider.setFailing(false);
    expect(await retryPendingProviderWork(deps)).toEqual({ unsubscribes: 1, confirmations: 0, failures: 0 });
    expect(provider.contacts.get("person@example.com")!.blocked).toBe(true);
    expect(await subscriberByEmail(t, "person@example.com")).not.toHaveProperty("providerUnsubscribePending");
  });

  it("re-blocks a contact the provider shows active after a local opt-out", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUp(deps, input, "203.0.113.1");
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

  it("webhooks only trigger a read of the provider's state", async () => {
    vi.spyOn(console, "info").mockImplementation(() => {});
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUp(deps, input, "203.0.113.1");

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
    vi.spyOn(console, "info").mockImplementation(() => {});
    const t = newBackend();
    const { deps, provider } = serviceDeps(t);
    await signUp(deps, input, "203.0.113.1");
    const token = provider.contacts.get("person@example.com")!.preferenceToken;
    let last;
    for (let index = 0; index < 21; index += 1) {
      last = await managePreferences(deps, token, { action: "update-season", season: "unknown" }, "198.51.100.7");
    }
    expect(last).toEqual({ kind: "rate-limited" });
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
