import { ConvexError } from "convex/values";
import { NEWSLETTER_DISABLED } from "./newsletterModel";

/*
 * Server-to-server authentication (T14.6 B2, docs/BACKEND-SECURITY.md).
 *
 * Public Convex functions are the only kind ConvexHttpClient can call, so
 * each one checks a per-deployment secret that only the website server holds.
 * Deployment environment variables:
 *
 * - CONVEX_SERVER_SECRET: the secret (≥ 32 characters). Without it every
 *   check fails closed.
 * - CONVEX_SERVER_SECRET_PREVIOUS: optional, accepted too while a new secret
 *   is rolled out to the Worker. Unset once the rotation is done.
 * - FORM_AUTH_REQUIRED: temporary rollout switch for the two form mutations
 *   ("true" = a secret is required). Until it is set they also accept calls
 *   without a secret (the website before PR B, the Vercel rollback site).
 *   The newsletter functions always require the secret.
 * - NEWSLETTER_BACKEND_ENABLED: "true" to allow the newsletter functions.
 *   Independent of the secret: holding the secret does not open them.
 */

const MIN_SECRET_LENGTH = 32;

function timingSafeEqual(a: string, b: string) {
  let diff = a.length ^ b.length;
  for (let index = 0; index < Math.max(a.length, b.length); index += 1) {
    diff |= (a.charCodeAt(index) || 0) ^ (b.charCodeAt(index) || 0);
  }
  return diff === 0;
}

function acceptedSecrets() {
  return [process.env.CONVEX_SERVER_SECRET, process.env.CONVEX_SERVER_SECRET_PREVIOUS].filter(
    (secret): secret is string => typeof secret === "string" && secret.length >= MIN_SECRET_LENGTH,
  );
}

/** Fails closed when the deployment has no secret configured. */
export function requireServer(secret: string) {
  // Compare with every accepted secret, so the time doesn't say which matched.
  const matches = acceptedSecrets().map((expected) => timingSafeEqual(secret, expected));
  if (!matches.includes(true)) throw new ConvexError("Unauthorized.");
}

export function isFormAuthRequired() {
  return process.env.FORM_AUTH_REQUIRED === "true";
}

/** A hex HMAC of the client IP, computed by the website server. */
function requireClientKey(clientKey: string) {
  if (!/^[a-f0-9]{64}$/.test(clientKey)) throw new ConvexError("Invalid request.");
}

/**
 * For the form mutations. A secret, when sent, must be right. Without one the
 * call is accepted only while FORM_AUTH_REQUIRED is off; once it is on, the
 * client key is required too, so every call has a per-client limit.
 */
export function requireFormCaller(serverSecret: string | undefined, clientKey: string | undefined) {
  if (serverSecret !== undefined) requireServer(serverSecret);
  else if (isFormAuthRequired()) throw new ConvexError("Unauthorized.");

  if (clientKey !== undefined) requireClientKey(clientKey);
  else if (isFormAuthRequired()) throw new ConvexError("Invalid request.");
}

/** For every newsletter function: the server secret, then the backend gate. */
export function requireNewsletter(serverSecret: string, clientKey?: string) {
  requireServer(serverSecret);
  if (process.env.NEWSLETTER_BACKEND_ENABLED !== "true") {
    throw new ConvexError({ code: NEWSLETTER_DISABLED });
  }
  if (clientKey !== undefined) requireClientKey(clientKey);
}
