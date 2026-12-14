import type { NextRequest } from "next/server";
import { ConvexError } from "convex/values";
import { api } from "../../../../convex/_generated/api";
import { CONTACT_SENT, FORM_RATE_LIMITS, INVALID_REQUEST, parseContact } from "../../../../convex/formModel";
import { isConvexConfigured, logConvexError, runMutation } from "@/lib/convex-server";
import { getClientIp } from "@/lib/client-ip";
import { TOO_MANY, isAcceptableBrowserRequest, json } from "@/lib/newsletter/http";
import { readJsonBody } from "@/lib/newsletter/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A 1,000-character message is at most 4 KB of UTF-8, plus names and email.
const MAX_BODY_BYTES = 8192;

const UNAVAILABLE = "Contact form is not available yet. Please try again later.";
const FAILED = "Unable to send your message right now. Please try again later.";

// Best effort, per Worker isolate. Replaced by the Convex limiter in PR B.
const { max: MAX_REQUESTS, windowMs: WINDOW_MS } = FORM_RATE_LIMITS.contactPerClient;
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

  const parsed = parseContact(await readJsonBody(request, MAX_BODY_BYTES));
  if (!parsed.ok) {
    return json({ error: parsed.error }, 400);
  }

  try {
    await runMutation(api.contact.submit, parsed.value);
    return json({ message: CONTACT_SENT });
  } catch (error) {
    // Already validated here; never pass Convex's own message on.
    if (error instanceof ConvexError) {
      return json({ error: INVALID_REQUEST }, 400);
    }

    logConvexError("Contact submission failed:", error);
    return json({ error: FAILED }, 500);
  }
}
