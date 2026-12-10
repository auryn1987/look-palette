import { timingSafeEqual } from "./security";

export const UNAVAILABLE = "The newsletter isn’t available right now. Please try again later.";
/** Every accepted signup gets this answer, whatever state the address is in. */
export const SIGNUP_ACCEPTED =
  "Check your inbox. If this address can join, we\u2019ve sent a link to confirm your subscription.";
export const TOO_MANY = "Too many requests. Please try again later.";

export function json(body: unknown, status = 200) {
  return Response.json(body, { status, headers: { "cache-control": "no-store" } });
}

export function notFound() {
  return new Response("Not found", { status: 404, headers: { "cache-control": "no-store" } });
}

/**
 * Browser-facing routes accept only same-origin JSON. A cross-site form cannot
 * send `application/json` without a CORS preflight (which these routes never
 * answer), and a browser always sends `Origin` on a cross-origin POST.
 */
export function isAcceptableBrowserRequest(request: Request) {
  const contentType = request.headers.get("content-type") ?? "";
  if (!contentType.toLowerCase().startsWith("application/json")) return false;

  const origin = request.headers.get("origin");
  if (!origin) return true;
  try {
    return new URL(origin).host === new URL(request.url).host;
  } catch {
    return false;
  }
}

/** `Authorization: Bearer <token>` against a configured secret (≥ 32 chars). */
export function hasBearer(request: Request, expected: string | undefined) {
  const secret = expected?.trim();
  if (!secret || secret.length < 32) return false;
  const header = request.headers.get("authorization") ?? "";
  const match = /^Bearer (.+)$/.exec(header);
  return Boolean(match && timingSafeEqual(match[1], secret));
}
