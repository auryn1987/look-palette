import type { NextRequest } from "next/server";
import { isNewsletterEnabled } from "@/lib/newsletter/access";
import { hasBearer, json, notFound } from "@/lib/newsletter/http";
import { redactForLog } from "@/lib/newsletter/security";
import { getNewsletterDeps } from "@/lib/newsletter/server";
import { retryPendingProviderWork } from "@/lib/newsletter/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Retries provider work that failed earlier (opt-outs not yet pushed,
 * confirmation emails not yet requested). For a scheduled job holding
 * `NEWSLETTER_RECONCILE_TOKEN`; not called by the website.
 */
export async function POST(request: NextRequest) {
  if (!isNewsletterEnabled()) return notFound();
  if (!hasBearer(request, process.env.NEWSLETTER_RECONCILE_TOKEN)) {
    return json({ error: "Unauthorized." }, 401);
  }

  const deps = getNewsletterDeps();
  if (!deps) return json({ error: "Unavailable." }, 503);

  try {
    return json(await retryPendingProviderWork(deps));
  } catch (error) {
    console.error("Newsletter reconcile failed:", redactForLog(error instanceof Error ? error.message : String(error)));
    return json({ error: "Retry later." }, 503);
  }
}
