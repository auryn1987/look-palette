import { getConvexServerSecret, getRateLimitKeySecret, isConvexConfigured, runMutation, runQuery } from "@/lib/convex-server";
import { resolveNewsletterProvider } from "./provider";
import type { NewsletterDeps } from "./service";

/**
 * The newsletter's server dependencies for this environment, or null when any
 * of them is missing (the routes then answer 503 and nothing is written).
 */
export function getNewsletterDeps(): NewsletterDeps | null {
  const serverSecret = getConvexServerSecret();
  const clientKeySecret = getRateLimitKeySecret();
  const { provider, environment, reason, testRecipients } = resolveNewsletterProvider();

  if (!isConvexConfigured() || !serverSecret || !clientKeySecret || !provider) {
    console.warn("Newsletter is not configured:", {
      environment,
      convexServerSecret: Boolean(serverSecret),
      rateLimitKeySecret: Boolean(clientKeySecret),
      provider: provider?.name ?? null,
      reason,
    });
    return null;
  }

  return {
    serverSecret,
    clientKeySecret,
    provider,
    backend: { mutation: runMutation, query: runQuery },
    ...(testRecipients ? { testRecipients } : {}),
  };
}
