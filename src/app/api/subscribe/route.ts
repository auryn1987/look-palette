import type { NextRequest } from "next/server";
import { ConvexError } from "convex/values";
import { api } from "../../../../convex/_generated/api";
import { FORM_RATE_LIMITS, INVALID_REQUEST, WAITLIST_ACCEPTED, parseWaitlist } from "../../../../convex/formModel";
import { isConvexConfigured, logConvexError, runMutation } from "@/lib/convex-server";
import { getClientIp } from "@/lib/client-ip";
import { TOO_MANY, isAcceptableBrowserRequest, json } from "@/lib/newsletter/http";
import { readJsonBody, withMinimumDuration } from "@/lib/newsletter/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// New and already-listed addresses get the same status, body and message
// (T14.6 B1). The floor makes the two paths take similar time; it narrows,
// but cannot remove, a timing difference. Until the Convex functions are
// updated (T14.6 PR B), a direct call to Convex still reports duplicates.
const MINIMUM_RESPONSE_MS = 600;
const MAX_BODY_BYTES = 2048;

const UNAVAILABLE = "Waitlist is not available yet. Please try again later.";
const FAILED = "Unable to join the list right now. Please try again later.";

// Best effort, per Worker isolate. Replaced by the Convex limiter in PR B.
const { max: MAX_REQUESTS, windowMs: WINDOW_MS } = FORM_RATE_LIMITS.waitlistPerClient;
const rateLimitStore = new Map<string, { count: number; resetTime: number }>();

function checkRateLimit(ip: string) {
  const now = Date.now();
  const record = rateLimitStore.get(ip);

  if (!record || now > record.resetTime) {
    rateLimitStore.set(ip, { count: 1, resetTime: now + WINDOW_MS });
    return true;
  }

  if (record.count >= MAX_REQUESTS) {
    return false;
  }

  record.count += 1;
  rateLimitStore.set(ip, record);
  return true;
}

export async function POST(request: NextRequest) {
  if (!isAcceptableBrowserRequest(request)) {
    return json({ error: INVALID_REQUEST }, 400);
  }

  if (!checkRateLimit(getClientIp(request.headers))) {
    return json({ error: TOO_MANY }, 429);
  }

  if (!isConvexConfigured()) {
    return json({ error: UNAVAILABLE }, 503);
  }

  const parsed = parseWaitlist(await readJsonBody(request, MAX_BODY_BYTES));
  if (!parsed.ok) {
    return json({ error: parsed.error }, 400);
  }

  return withMinimumDuration(MINIMUM_RESPONSE_MS, async () => {
    try {
      // The result says whether the address was new; it is deliberately unused.
      await runMutation(api.waitlist.subscribe, parsed.value);
      return json({ message: WAITLIST_ACCEPTED });
    } catch (error) {
      // The input was already validated here, so Convex rejecting it is
      // unexpected: answer generically, never with Convex's own message.
      if (error instanceof ConvexError) {
        return json({ error: INVALID_REQUEST }, 400);
      }

      logConvexError("Waitlist signup failed:", error);
      return json({ error: FAILED }, 500);
    }
  });
}
