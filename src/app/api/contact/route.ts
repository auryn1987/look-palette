import type { NextRequest } from "next/server";
import { ConvexError } from "convex/values";
import { api } from "../../../../convex/_generated/api";
import { CONTACT_SENT, INVALID_REQUEST, parseContact } from "../../../../convex/formModel";
import { formCredentials, isConvexConfigured, logConvexError, runMutation } from "@/lib/convex-server";
import { TOO_MANY, isAcceptableBrowserRequest, json } from "@/lib/newsletter/http";
import { readJsonBody } from "@/lib/newsletter/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// A 1,000-character message is at most 4 KB of UTF-8, plus names and email.
const MAX_BODY_BYTES = 8192;

const UNAVAILABLE = "Contact form is not available yet. Please try again later.";
const FAILED = "Unable to send your message right now. Please try again later.";

// Rate limits and the duplicate-message check are in Convex
// (convex/contact.ts). Requests rejected here never reach Convex.
export async function POST(request: NextRequest) {
  if (!isAcceptableBrowserRequest(request)) {
    return json({ error: INVALID_REQUEST }, 400);
  }

  if (!isConvexConfigured()) {
    return json({ error: UNAVAILABLE }, 503);
  }

  const parsed = parseContact(await readJsonBody(request, MAX_BODY_BYTES));
  if (!parsed.ok) {
    return json({ error: parsed.error }, 400);
  }

  try {
    const result = await runMutation(api.contact.submit, {
      ...parsed.value,
      ...(await formCredentials(request.headers)),
    });
    // `?.`: a Convex deployment from before T14.6 PR B returns nothing.
    if (result?.outcome === "rate-limited") return json({ error: TOO_MANY }, 429);
    if (result?.outcome === "invalid") return json({ error: INVALID_REQUEST }, 400);
    // A duplicate within the window is answered the same; it is not stored.
    return json({ message: CONTACT_SENT });
  } catch (error) {
    // Already validated here; never pass Convex's own message on.
    if (error instanceof ConvexError) {
      logConvexError("Contact submission rejected:", error);
      return json({ error: INVALID_REQUEST }, 400);
    }

    logConvexError("Contact submission failed:", error);
    return json({ error: FAILED }, 500);
  }
}
