#!/usr/bin/env node
// Prepares the shared Brevo account for the newsletter TEST integration
// (docs/NEWSLETTER.md §5). Idempotent: it only creates what is missing.
//
// Usage:
//   BREVO_SETUP_API_KEY=… node scripts/brevo-setup.mjs            # read-only plan
//   BREVO_SETUP_API_KEY=… node scripts/brevo-setup.mjs --apply    # create missing items
//
// --apply creates: the five contact attributes (text), the "Look Palette"
// folder, the "LP TEST newsletter" list and the "LP TEST" double opt-in
// template. With NEWSLETTER_WEBHOOK_URL and NEWSLETTER_WEBHOOK_TOKEN set, it
// also creates the bearer-authenticated marketing webhook.
//
// It never reads, creates or changes contacts, never sends email, never
// deletes anything, and never prints the API key or the webhook token. The
// plan also prints the DNS records Brevo requires for lookpalette.com.

export const ATTRIBUTES = ["SEASON", "LP_ID", "LP_DOI_NONCE", "LP_PREF_TOKEN", "LP_CONSENT"];
export const FOLDER_NAME = "Look Palette";
export const TEST_LIST_NAME = "LP TEST newsletter";
export const DOI_TEMPLATE_NAME = "LP TEST newsletter: confirm your subscription";
export const WEBHOOK_EVENTS = ["unsubscribed", "hardBounce", "spam", "listAddition", "contactUpdated", "contactDeleted"];
export const SENDER = { name: "Look Palette", email: "hey@lookpalette.com" };
export const DOMAIN = "lookpalette.com";

const DOI_HTML = `<!doctype html>
<html lang="en"><body style="margin:0;padding:24px;background:#faf6ef;font-family:Arial,Helvetica,sans-serif;color:#191510">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center">
<table role="presentation" width="100%" style="max-width:560px;background:#ffffff;border-radius:16px;padding:32px">
<tr><td>
<p style="font-size:14px;letter-spacing:2px;text-transform:uppercase;margin:0 0 16px">Look Palette</p>
<h1 style="font-size:24px;margin:0 0 16px">Confirm your newsletter subscription</h1>
<p style="font-size:16px;line-height:24px;margin:0 0 24px">Someone, hopefully you, asked to receive the Look Palette newsletter at this address. Confirm to start receiving colour and style notes for your season.</p>
<p style="margin:0 0 24px"><a href="{{ params.DOIurl }}" style="display:inline-block;background:#191510;color:#ffffff;text-decoration:none;padding:14px 22px;border-radius:999px;font-weight:bold">Confirm my subscription</a></p>
<p style="font-size:14px;line-height:22px;color:#5f564f;margin:0">If you didn't ask for this, ignore this email and you won't hear from us.</p>
</td></tr></table>
</td></tr></table>
</body></html>`;

export function createClient({ apiKey, fetchImpl = fetch, baseUrl = "https://api.brevo.com/v3" }) {
  const calls = [];
  async function call(method, path, body) {
    if (/\/contacts(\/|$)(?!attributes|folders|lists)/.test(path) || method === "DELETE") {
      throw new Error(`refusing ${method} ${path}`);
    }
    calls.push(`${method} ${path}`);
    const response = await fetchImpl(`${baseUrl}${path}`, {
      method,
      headers: {
        "api-key": apiKey,
        accept: "application/json",
        ...(body === undefined ? {} : { "content-type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const data = text ? JSON.parse(text) : {};
    if (!response.ok) {
      const error = new Error(`${method} ${path} -> ${response.status} ${data.code ?? ""} ${data.message ?? ""}`.trim());
      error.status = response.status;
      throw error;
    }
    return data;
  }
  return { call, calls };
}

/** Reads the account and returns what exists and what would be created. */
/** Brevo answers an empty collection with 400/404 "document_not_found". */
async function listOrEmpty(client, path) {
  try {
    return await client.call("GET", path);
  } catch (error) {
    if ((error.status === 400 || error.status === 404) && /document_not_found/.test(error.message)) return {};
    throw error;
  }
}

export async function plan(client) {
  const [attributes, folders, lists, templates, webhooks, senders] = await Promise.all([
    client.call("GET", "/contacts/attributes"),
    listOrEmpty(client, "/contacts/folders?limit=50&offset=0"),
    listOrEmpty(client, "/contacts/lists?limit=50&offset=0"),
    listOrEmpty(client, "/smtp/templates?limit=50&offset=0"),
    listOrEmpty(client, "/webhooks?type=marketing"),
    listOrEmpty(client, "/senders"),
  ]);
  let domain = null;
  try {
    domain = await client.call("GET", `/senders/domains/${DOMAIN}`);
  } catch (error) {
    domain = { error: error.message };
  }

  const existingAttributes = new Map((attributes.attributes ?? []).map((a) => [a.name, a]));
  const folder = (folders.folders ?? []).find((f) => f.name === FOLDER_NAME) ?? null;
  const list = (lists.lists ?? []).find((l) => l.name === TEST_LIST_NAME) ?? null;
  const template = (templates.templates ?? []).find((t) => t.name === DOI_TEMPLATE_NAME) ?? null;
  const sender = (senders.senders ?? []).find((s) => s.email === SENDER.email) ?? null;

  return {
    attributes: ATTRIBUTES.map((name) => {
      const found = existingAttributes.get(name);
      return { name, exists: Boolean(found), type: found?.type ?? null, ok: !found || found.type === "text" };
    }),
    folder,
    list,
    template,
    sender,
    webhooks: (webhooks.webhooks ?? []).map((w) => ({ id: w.id, url: w.url, events: w.events })),
    domain,
    otherLists: (lists.lists ?? []).filter((l) => l.name !== TEST_LIST_NAME).map((l) => ({ id: l.id, name: l.name, subscribers: l.uniqueSubscribers })),
  };
}

export async function apply(client, current, { webhookUrl, webhookToken } = {}) {
  const created = [];
  for (const attribute of current.attributes) {
    if (!attribute.exists) {
      await client.call("POST", `/contacts/attributes/normal/${attribute.name}`, { type: "text" });
      created.push(`attribute ${attribute.name}`);
    }
  }
  let folderId = current.folder?.id;
  if (!folderId) {
    folderId = (await client.call("POST", "/contacts/folders", { name: FOLDER_NAME })).id;
    created.push(`folder ${FOLDER_NAME} (${folderId})`);
  }
  if (!current.list) {
    const { id } = await client.call("POST", "/contacts/lists", { name: TEST_LIST_NAME, folderId });
    created.push(`list ${TEST_LIST_NAME} (${id})`);
  }
  if (!current.template) {
    if (!current.sender?.active) {
      created.push(`SKIPPED template: sender ${SENDER.email} is not verified yet`);
    } else {
      const { id } = await client.call("POST", "/smtp/templates", {
        templateName: DOI_TEMPLATE_NAME,
        subject: "Confirm your Look Palette newsletter subscription",
        sender: SENDER,
        replyTo: SENDER.email,
        htmlContent: DOI_HTML,
        isActive: true,
        tag: "optin",
      });
      created.push(`template ${DOI_TEMPLATE_NAME} (${id})`);
    }
  }
  if (webhookUrl && webhookToken) {
    if (!/^https:\/\//.test(webhookUrl)) throw new Error("NEWSLETTER_WEBHOOK_URL must be https");
    if (webhookToken.length < 32) throw new Error("NEWSLETTER_WEBHOOK_TOKEN must be at least 32 characters");
    if (current.webhooks.some((w) => w.url === webhookUrl)) {
      created.push(`webhook for ${webhookUrl} already exists (not changed)`);
    } else {
      const { id } = await client.call("POST", "/webhooks", {
        type: "marketing",
        url: webhookUrl,
        events: WEBHOOK_EVENTS,
        description: "Look Palette newsletter",
        auth: { type: "bearer", token: webhookToken },
      });
      created.push(`webhook ${id} -> ${webhookUrl}`);
    }
  }
  return created;
}

function printPlan(current) {
  const line = (label, value) => console.log(`${label.padEnd(26)} ${value}`);
  for (const a of current.attributes) {
    line(`attribute ${a.name}`, a.exists ? (a.ok ? "exists (text)" : `EXISTS WITH TYPE ${a.type}: fix by hand`) : "missing → create (text)");
  }
  line("folder", current.folder ? `exists (${current.folder.id})` : `missing → create "${FOLDER_NAME}"`);
  line("test list", current.list ? `exists (id ${current.list.id})` : `missing → create "${TEST_LIST_NAME}"`);
  line("DOI template", current.template ? `exists (id ${current.template.id}, active ${current.template.isActive}, tag ${current.template.tag || "none"})` : "missing → create (needs a verified sender)");
  line("sender", current.sender ? `${current.sender.email} (active ${current.sender.active})` : `${SENDER.email} missing: add and verify in the dashboard`);
  line("marketing webhooks", current.webhooks.length ? current.webhooks.map((w) => `${w.id} ${w.url}`).join("; ") : "none");
  line("other lists", current.otherLists.length ? current.otherLists.map((l) => `${l.id} "${l.name}" (${l.subscribers ?? "?"})`).join("; ") : "none");
  console.log("\nDNS records Brevo requires for", DOMAIN);
  if (current.domain?.error) {
    console.log("  not available:", current.domain.error, "(add the domain in Senders, Domains & Dedicated IPs first)");
  } else {
    console.log(JSON.stringify({ authenticated: current.domain?.authenticated, verified: current.domain?.verified, dns_records: current.domain?.dns_records }, null, 2));
  }
}

async function main() {
  const apiKey = process.env.BREVO_SETUP_API_KEY?.trim();
  if (!apiKey) {
    console.error("Set BREVO_SETUP_API_KEY (never commit it).");
    process.exit(2);
  }
  const client = createClient({ apiKey });
  const current = await plan(client);
  printPlan(current);
  if (process.argv.includes("--apply")) {
    const created = await apply(client, current, {
      webhookUrl: process.env.NEWSLETTER_WEBHOOK_URL?.trim(),
      webhookToken: process.env.NEWSLETTER_WEBHOOK_TOKEN?.trim(),
    });
    console.log("\nApplied:", created.length ? `\n  ${created.join("\n  ")}` : " nothing to do");
  } else {
    console.log("\nRead-only plan. Re-run with --apply to create the missing items.");
  }
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((error) => {
    console.error(error.message);
    process.exit(1);
  });
}
