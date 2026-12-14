import type { NextRequest } from "next/server";
import { ConvexError } from "convex/values";
import { api } from "../../../../convex/_generated/api";
import { INVALID_REQUEST, WAITLIST_ACCEPTED, parseWaitlist } from "../../../../convex/formModel";
import { formCredentials, isConvexConfigured, logConvexError, runMutation } from "@/lib/convex-server";
import { TOO_MANY, isAcceptableBrowserRequest, json } from "@/lib/newsletter/http";
import { readJsonBody, withMinimumDuration } from "@/lib/newsletter/security";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

// New and already-listed addresses get the same status, body and message
// (T14.6 B1); Convex returns the same outcome for both. The floor makes the
// two paths take similar time; it narrows, but cannot remove, a timing
// difference.
const MINIMUM_RESPONSE_MS = 600;
const MAX_BODY_BYTES = 2048;

const UNAVAILABLE = "Waitlist is not available yet. Please try again later.";
const FAILED = "Unable to join the list right now. Please try again later.";

// Rate limits are counted in Convex (convex/waitlist.ts, FORM_RATE_LIMITS),
// per client key and overall. Requests rejected here never reach Convex.
export async function POST(request: NextRequest) {
  if (!isAcceptableBrowserRequest(request)) {
    return json({ error: INVALID_REQUEST }, 400);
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
      const result = await runMutation(api.waitlist.subscribe, {
        ...parsed.value,
        ...(await formCredentials(request.headers)),
      });
      // `?.`: a Convex deployment from before T14.6 PR B returns no outcome.
      if (result?.outcome === "rate-limited") return json({ error: TOO_MANY }, 429);
      if (result?.outcome === "invalid") return json({ error: INVALID_REQUEST }, 400);
      return json({ message: WAITLIST_ACCEPTED });
    } catch (error) {
      // Convex rejected the call (authentication or input already validated
      // here): answer generically, never with Convex's own message.
      if (error instanceof ConvexError) {
        logConvexError("Waitlist signup rejected:", error);
        return json({ error: INVALID_REQUEST }, 400);
      }

      logConvexError("Waitlist signup failed:", error);
      return json({ error: FAILED }, 500);
    }
  });
}
