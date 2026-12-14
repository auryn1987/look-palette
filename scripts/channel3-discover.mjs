// Channel3 product discovery for live staging (T15.4 step F). One paid search
// (1 credit) per run, reserved first with the persistent limits on the
// development Convex deployment, and only while the account has free credits
// left (the operator reads the number from the Channel3 dashboard). Results
// are printed for the operator only and never saved. Never run by the website.
//
//   CHANNEL3_API_KEY=… CONVEX_SERVER_SECRET=… node --env-file=.env.local \
//     scripts/channel3-discover.mjs --query="women's crew neck sweater" \
//     --remaining-free-credits=980 [--limit=10]

import { liveSetup } from "./shop-curation/live.mjs";

const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.slice(name.length + 3);
const query = arg("query")?.trim();
const remaining = Number(arg("remaining-free-credits"));
const limit = Math.min(Math.max(Number(arg("limit") ?? 10) || 10, 1), 30);
if (!query || query.length > 200) throw new Error("--query is required (at most 200 characters).");
if (!Number.isSafeInteger(remaining) || remaining < 1) throw new Error("--remaining-free-credits (from the dashboard) is required.");

const live = await liveSetup();
const reservation = await live.reserveSearch(remaining);
if (!reservation.ok) {
  console.error(`Search refused by the usage limits: ${reservation.reason}. Nothing was sent.`);
  process.exit(1);
}

const response = await fetch("https://api.trychannel3.com/v1/search", {
  method: "POST",
  headers: { "content-type": "application/json", accept: "application/json", "x-api-key": live.key },
  body: JSON.stringify({ query, limit, filters: { conditions: ["new"] } }),
  redirect: "error",
  signal: AbortSignal.timeout(10_000),
});
if (response.status === 429) await live.pause(Number(response.headers.get("Retry-After")) || 5);
if (!response.ok) {
  console.error(`Search failed: HTTP ${response.status}. Not retried.`);
  process.exit(1);
}

const body = await response.json();
const products = Array.isArray(body?.products) ? body.products : Array.isArray(body) ? body : [];
for (const product of products) {
  const colours = (product?.variants?.options ?? []).find((o) => o?.name === "Color")?.values ?? [];
  const selected = (product?.variants?.selected ?? []).find((s) => s?.name === "Color")?.label ?? "?";
  console.log(`\n${product?.id}  ${String(product?.title ?? "").slice(0, 80)}  [${selected}]`);
  for (const value of colours.slice(0, 12)) console.log(`   ${String(value?.label ?? "").padEnd(24)} ${value?.product_id ?? "(no id)"}`);
}
const usage = await live.status();
console.log(`\n${products.length} products. Usage: ${usage.dailyRequests.used}/${usage.dailyRequests.limit} requests today, ${usage.monthlyCredits.used}/${usage.monthlyCredits.limit} credits this month.`);
