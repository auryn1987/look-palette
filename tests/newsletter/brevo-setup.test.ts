import { describe, expect, it } from "vitest";
import { ATTRIBUTES, TEST_LIST_NAME, apply, createClient, plan } from "../../scripts/brevo-setup.mjs";

function fakeBrevo(
  state: { attributes?: string[]; senderActive?: boolean; lists?: Array<{ id: number; name: string }>; noWebhooks?: boolean } = {},
) {
  const requests: Array<{ method: string; path: string; body?: unknown }> = [];
  const fetchImpl = async (url: string, init: RequestInit) => {
    const path = url.replace("https://api.brevo.com/v3", "");
    const body = init.body ? JSON.parse(init.body as string) : undefined;
    requests.push({ method: init.method!, path, body });
    const json = (data: unknown) => new Response(JSON.stringify(data), { status: 200 });
    if (init.method === "GET") {
      if (path === "/contacts/attributes") return json({ attributes: (state.attributes ?? []).map((name) => ({ name, type: "text" })) });
      if (path.startsWith("/contacts/folders")) return json({ folders: [] });
      if (path.startsWith("/contacts/lists")) return json({ lists: state.lists ?? [] });
      if (path.startsWith("/smtp/templates")) return json({ templates: [] });
      if (path.startsWith("/webhooks")) {
        // What Brevo answers for an account with no webhooks.
        if (state.noWebhooks) {
          return new Response(JSON.stringify({ code: "document_not_found", message: "Webhook record does not exist" }), { status: 400 });
        }
        return json({ webhooks: [] });
      }
      if (path === "/senders") return json({ senders: [{ email: "hey@lookpalette.com", active: state.senderActive ?? true }] });
      if (path.startsWith("/senders/domains/")) return json({ authenticated: false, dns_records: { brevo_code: { type: "TXT" } } });
    }
    return new Response(JSON.stringify({ id: requests.length }), { status: 201 });
  };
  return { client: createClient({ apiKey: "k", fetchImpl: fetchImpl as unknown as typeof fetch }), requests };
}

describe("scripts/brevo-setup.mjs", () => {
  it("plans with GET requests only", async () => {
    const { client, requests } = fakeBrevo({ lists: [{ id: 3, name: "Production newsletter" }] });
    const current = await plan(client);
    expect(requests.every((r) => r.method === "GET")).toBe(true);
    expect(current.attributes.map((a: { exists: boolean }) => a.exists)).toEqual(ATTRIBUTES.map(() => false));
    expect(current.otherLists).toEqual([{ id: 3, name: "Production newsletter", subscribers: undefined }]);
  });

  it("creates only what is missing: text attributes, folder, test list, DOI template, bearer webhook", async () => {
    const { client, requests } = fakeBrevo({ attributes: ["SEASON"] });
    const current = await plan(client);
    requests.length = 0;
    await apply(client, current, { webhookUrl: "https://staging.example/api/newsletter/webhook", webhookToken: "t".repeat(48) });
    const writes = requests.map((r) => `${r.method} ${r.path}`);
    expect(writes).toEqual([
      "POST /contacts/attributes/normal/LP_ID",
      "POST /contacts/attributes/normal/LP_DOI_NONCE",
      "POST /contacts/attributes/normal/LP_PREF_TOKEN",
      "POST /contacts/attributes/normal/LP_CONSENT",
      "POST /contacts/folders",
      "POST /contacts/lists",
      "POST /smtp/templates",
      "POST /webhooks",
    ]);
    expect(requests.find((r) => r.path === "/contacts/lists")!.body).toMatchObject({ name: TEST_LIST_NAME });
    expect(requests.find((r) => r.path === "/smtp/templates")!.body).toMatchObject({ tag: "optin", isActive: true });
    expect(JSON.stringify(requests.find((r) => r.path === "/smtp/templates")!.body)).toContain("{{ params.DOIurl }}");
    expect(requests.find((r) => r.path === "/webhooks")!.body).toMatchObject({ type: "marketing", auth: { type: "bearer" } });
  });

  it("treats Brevo's document_not_found for an empty collection as empty", async () => {
    const { client } = fakeBrevo({ noWebhooks: true });
    expect((await plan(client)).webhooks).toEqual([]);
  });

  it("skips the template until the sender is verified", async () => {
    const { client } = fakeBrevo({ senderActive: false });
    const created = await apply(client, await plan(client));
    expect(created.join("\n")).toMatch(/SKIPPED template/);
  });

  it("refuses contact endpoints and deletes", async () => {
    const { client } = fakeBrevo();
    await expect(client.call("GET", "/contacts/a%40b.co")).rejects.toThrow(/refusing/);
    await expect(client.call("POST", "/contacts/doubleOptinConfirmation", {})).rejects.toThrow(/refusing/);
    await expect(client.call("DELETE", "/webhooks/1")).rejects.toThrow(/refusing/);
  });
});
