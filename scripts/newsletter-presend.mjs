// Pre-send gate for a newsletter campaign (docs/NEWSLETTER-READINESS.md).
//
//   NEWSLETTER_RECONCILE_TOKEN=... node scripts/newsletter-presend.mjs <baseUrl> <contactCount>
//
// Runs the existing reconcile endpoint until every subscriber has been
// re-read from Brevo (25 per run) and opt-outs are pushed, then one final
// run that must find no pending opt-outs and no failures. <contactCount> is
// the number of contacts on the production list in Brevo. It sends nothing.
// Exit 0: the automated gate passed (the manual checks still apply). Exit 1:
// do not send.

export const SWEEP_SIZE = 25;

export async function runPresend({ baseUrl, token, contacts, fetchImpl = fetch, log = console.log }) {
  const runs = Math.ceil(contacts / SWEEP_SIZE) + 1;
  const totals = { unsubscribes: 0, confirmations: 0, attributes: 0, seasons: 0, swept: 0, failures: 0 };
  let last;

  for (let run = 1; run <= runs; run += 1) {
    const response = await fetchImpl(new URL("/api/newsletter/reconcile", baseUrl), {
      method: "POST",
      headers: { authorization: `Bearer ${token}` },
    });
    if (!response.ok) {
      log(`Run ${run}: HTTP ${response.status}. Do not send.`);
      return { ok: false, totals };
    }
    last = await response.json();
    for (const key of Object.keys(totals)) totals[key] += last[key] ?? 0;
    log(`Run ${run}/${runs}: ${JSON.stringify(last)}`);
  }

  const problems = [];
  if (totals.swept < contacts) problems.push(`only ${totals.swept} of ${contacts} contacts re-read`);
  if (last.unsubscribes > 0) problems.push(`${last.unsubscribes} opt-outs still pending in the final run`);
  if (last.failures > 0) problems.push(`${last.failures} failures in the final run`);

  if (problems.length > 0) {
    log(`Gate FAILED: ${problems.join("; ")}. Do not send.`);
    return { ok: false, totals };
  }
  log("Automated gate passed. Now complete the manual pre-send checklist before sending.");
  return { ok: true, totals };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const [baseUrl, count] = process.argv.slice(2);
  const token = process.env.NEWSLETTER_RECONCILE_TOKEN;
  const contacts = Number(count);
  if (!baseUrl || !Number.isInteger(contacts) || contacts < 0 || !token) {
    console.error("Usage: NEWSLETTER_RECONCILE_TOKEN=... node scripts/newsletter-presend.mjs <baseUrl> <contactCount>");
    process.exit(2);
  }
  const { ok } = await runPresend({ baseUrl, token, contacts });
  process.exit(ok ? 0 : 1);
}
