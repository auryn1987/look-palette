import type { NextRequest } from "next/server";
import { getClientIp } from "@/lib/client-ip";
import { isNewsletterEnabled } from "@/lib/newsletter/access";
import { TOO_MANY, UNAVAILABLE, isAcceptableBrowserRequest, json, notFound } from "@/lib/newsletter/http";
import { readJsonBody, redactForLog } from "@/lib/newsletter/security";
import { getNewsletterDeps } from "@/lib/newsletter/server";
import { managePreferences, parsePreferences } from "@/lib/newsletter/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const LINK_INVALID = "This link isn’t valid any more. Use the link in your most recent newsletter email.";

/**
 * "Manage preferences" links carry a random token (stored only as a hash).
 * The token travels in the POST body, never in a request the server logs as a
 * URL, and GET does nothing, so link scanners can't change anything.
 */
export async function POST(request: NextRequest) {
  if (!isNewsletterEnabled()) return notFound();
  if (!isAcceptableBrowserRequest(request)) return json({ error: "Invalid request." }, 400);

  const parsed = parsePreferences(await readJsonBody(request));
  if (!parsed) return json({ error: LINK_INVALID }, 404);

  const deps = getNewsletterDeps();
  if (!deps) return json({ error: UNAVAILABLE }, 503);

  try {
    const result = await managePreferences(deps, parsed.token, parsed.request, getClientIp(request.headers));
    switch (result.kind) {
      case "not-found":
        return json({ error: LINK_INVALID }, 404);
      case "rate-limited":
        return json({ error: TOO_MANY }, 429);
      case "ok":
        return json({ maskedEmail: result.maskedEmail, season: result.season, status: result.status });
    }
  } catch (error) {
    console.error("Newsletter preferences failed:", redactForLog(error instanceof Error ? error.message : String(error)));
    return json({ error: UNAVAILABLE }, 503);
  }
}
