import type { NextRequest } from "next/server";
import { isNewsletterEnabled } from "@/lib/newsletter/access";
import { hasBearer, json, notFound } from "@/lib/newsletter/http";
import { readJsonBody, redactForLog } from "@/lib/newsletter/security";
import { getNewsletterDeps } from "@/lib/newsletter/server";
import { handleWebhookEvents, parseBrevoWebhook } from "@/lib/newsletter/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Brevo marketing webhooks (unsubscribe, hard bounce, spam, list addition,
 * contact updated or deleted). Brevo does not sign payloads, so:
 * - the request must carry `Authorization: Bearer NEWSLETTER_WEBHOOK_TOKEN`
 *   (configured on the webhook in Brevo, different per environment);
 * - the body is only a hint of which addresses changed. Their state is read
 *   back from the Brevo API before anything is recorded, so a forged,
 *   replayed or out-of-order event cannot subscribe anyone or undo an opt-out.
 */
export async function POST(request: NextRequest) {
  if (!isNewsletterEnabled()) return notFound();
  if (!hasBearer(request, process.env.NEWSLETTER_WEBHOOK_TOKEN)) {
    return json({ error: "Unauthorized." }, 401);
  }

  const body = await readJsonBody(request, 64 * 1024);
  if (body === undefined) return json({ error: "Invalid request." }, 400);

  const deps = getNewsletterDeps();
  if (!deps) return json({ error: "Unavailable." }, 503);

  const events = parseBrevoWebhook(body);
  try {
    await handleWebhookEvents(deps, events);
    return json({ received: events.length });
  } catch (error) {
    // 5xx makes Brevo retry; processing is idempotent.
    console.error("Newsletter webhook failed:", redactForLog(error instanceof Error ? error.message : String(error)));
    return json({ error: "Retry later." }, 503);
  }
}
