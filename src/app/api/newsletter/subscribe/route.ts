import { type NextRequest, after } from "next/server";
import { ConvexError } from "convex/values";
import { NEWSLETTER_DISABLED } from "../../../../../convex/newsletterModel";
import { getClientIp } from "@/lib/client-ip";
import { isNewsletterEnabled } from "@/lib/newsletter/access";
import { SIGNUP_ACCEPTED, TOO_MANY, UNAVAILABLE, isAcceptableBrowserRequest, json, notFound } from "@/lib/newsletter/http";
import { readJsonBody, withMinimumDuration, redactForLog } from "@/lib/newsletter/security";
import { getNewsletterDeps } from "@/lib/newsletter/server";
import { parseSignup, signUp } from "@/lib/newsletter/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// The provider is called after the response, so every accepted signup does
// the same work before answering; the floor also hides Convex timing noise.
const MINIMUM_RESPONSE_MS = 600;

export async function POST(request: NextRequest) {
  if (!isNewsletterEnabled()) return notFound();
  if (!isAcceptableBrowserRequest(request)) return json({ error: "Invalid request." }, 400);

  const parsed = parseSignup(await readJsonBody(request));
  if (!parsed.ok) return json({ error: parsed.error }, 400);

  const deps = getNewsletterDeps();
  if (!deps) return json({ error: UNAVAILABLE }, 503);

  return withMinimumDuration(MINIMUM_RESPONSE_MS, async () => {
    try {
      const result = await signUp(deps, parsed.value, getClientIp(request.headers));
      if (result.kind === "rate-limited") return json({ error: TOO_MANY }, 429);
      // Only possible on staging with the real provider (never in production).
      if (result.kind === "not-a-test-recipient") {
        return json({ error: "This test site only accepts authorised test addresses." }, 403);
      }
      // The provider call runs after the response is sent (Workers waitUntil).
      if (result.followUp) after(result.followUp);
      return json({ message: SIGNUP_ACCEPTED }, 202);
    } catch (error) {
      // The backend gate (NEWSLETTER_BACKEND_ENABLED) is off: nothing was written.
      if (error instanceof ConvexError && error.data?.code === NEWSLETTER_DISABLED) {
        return json({ error: UNAVAILABLE }, 503);
      }
      if (error instanceof ConvexError) return json({ error: "Invalid request." }, 400);
      console.error("Newsletter signup failed:", redactForLog(error instanceof Error ? error.message : String(error)));
      return json({ error: UNAVAILABLE }, 503);
    }
  });
}
