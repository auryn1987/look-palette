// Scheduled newsletter reconciliation (docs/NEWSLETTER.md, "Reconciliation").
// A Cron Trigger calls the Worker's scheduled() handler, which sends the
// app's own reconcile route a request carrying NEWSLETTER_RECONCILE_TOKEN.
// No Cron Trigger is configured until the newsletter launches, and the route
// 404s while it is not launched.

/** Internal origin for the self-request; it never leaves the Worker. */
const INTERNAL_ORIGIN = "https://scheduled.internal";

export function reconcileRequest(env: Record<string, unknown>) {
  const token = typeof env.NEWSLETTER_RECONCILE_TOKEN === "string" ? env.NEWSLETTER_RECONCILE_TOKEN.trim() : "";
  if (token.length < 32) return null;
  return new Request(`${INTERNAL_ORIGIN}/api/newsletter/reconcile`, {
    method: "POST",
    headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
    body: "{}",
  });
}
