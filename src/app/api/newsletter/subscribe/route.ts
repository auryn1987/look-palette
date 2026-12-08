import type { NextRequest } from "next/server";
import { ConvexError } from "convex/values";
import { getClientIp } from "@/lib/client-ip";
import { isNewsletterEnabled } from "@/lib/newsletter/access";
import { SIGNUP_ACCEPTED, TOO_MANY, UNAVAILABLE, isAcceptableBrowserRequest, json, notFound } from "@/lib/newsletter/http";
import { readJsonBody, withMinimumDuration } from "@/lib/newsletter/security";
import { getNewsletterDeps } from "@/lib/newsletter/server";
import { parseSignup, signUp } from "@/lib/newsletter/service";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// Slower than any real branch, so timing doesn't reveal whether an email was sent.
const MINIMUM_RESPONSE_MS = 900;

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
      return result.kind === "rate-limited"
        ? json({ error: TOO_MANY }, 429)
        : json({ message: SIGNUP_ACCEPTED }, 202);
    } catch (error) {
      if (error instanceof ConvexError) return json({ error: "Invalid request." }, 400);
      console.error("Newsletter signup failed:", error instanceof Error ? error.message : String(error));
      return json({ error: UNAVAILABLE }, 503);
    }
  });
}
