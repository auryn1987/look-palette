// Shared by the live curation mode and scripts/channel3-discover.mjs
// (T15.4 step F). Server-side, local only. Every Channel3 request is reserved
// first with the persistent usage limits on the development Convex deployment
// (convex/providerUsage.ts: kill switch, daily requests, monthly credits).
//
// Needs, in the environment (never printed):
//   CHANNEL3_API_KEY      a development key
//   CONVEX_SERVER_SECRET  the development deployment's server secret
//   CONVEX_URL or NEXT_PUBLIC_CONVEX_URL  the development deployment (never production)

import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "../..");
const { runnerImport } = await import(join(ROOT, "node_modules/vite/dist/node/index.js"));
const viteConfig = { configFile: false, root: ROOT, logLevel: "error", resolve: { alias: { "@": join(ROOT, "src") } } };
export const load = async (p) => (await runnerImport(join(ROOT, p), viteConfig)).module;

export async function liveSetup() {
  const key = process.env.CHANNEL3_API_KEY?.trim();
  if (!key || key.length < 16) throw new Error("CHANNEL3_API_KEY is not set.");
  const { resolveConvexTarget, getConvexServerSecret } = await load("src/lib/convex-server.ts");
  const target = resolveConvexTarget({ ...process.env, LOOK_PALETTE_ENV: undefined, VERCEL: undefined, VERCEL_ENV: undefined });
  if (target.environment !== "development" || !target.url) throw new Error(`No development Convex deployment: ${target.reason ?? "unknown"}`);
  const serverSecret = getConvexServerSecret();
  if (!serverSecret) throw new Error("CONVEX_SERVER_SECRET is not set.");

  const { ConvexHttpClient } = await import(join(ROOT, "node_modules/convex/dist/esm/browser/index.js"));
  const { api } = await load("convex/_generated/api.js");
  const client = new ConvexHttpClient(target.url);
  const { createConvexUsageGuard } = await load("src/lib/shop/usage.ts");
  const { channel3Transport, createChannel3Provider } = await load("src/lib/shop/channel3.ts");
  const mutation = (ref, args) => client.mutation(ref, { ...args, serverSecret });
  return {
    key,
    usage: createConvexUsageGuard(mutation),
    status: () => client.query(api.providerUsage.status, { serverSecret, provider: "channel3" }),
    reserveSearch: (remainingFreeCredits) => mutation(api.providerUsage.reserve, { provider: "channel3", kind: "discovery", remainingFreeCredits }),
    pause: (seconds) => mutation(api.providerUsage.pause, { provider: "channel3", seconds }),
    provider: (catalogue) => createChannel3Provider({ transport: channel3Transport(key), usage: createConvexUsageGuard(mutation), catalogue }),
  };
}
