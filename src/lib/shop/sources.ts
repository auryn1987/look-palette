/**
 * Where the shop pages get their data (T15.4 step F).
 *
 * Normally: the synthetic fixture provider and the bundled synthetic store.
 *
 * Live staging (access-controlled, `worker/shop-access.ts`): the Channel3
 * provider, with temporary curation records held in memory for each request.
 * Every one of these must hold, or the live mode is not used:
 * - the shop preview is enabled on a Cloudflare `preview` build (never
 *   production);
 * - `SHOP_LIVE_PROVIDER=channel3`;
 * - `CHANNEL3_API_KEY` (a separate development key);
 * - a Convex URL and `CONVEX_SERVER_SECRET` for the usage limits and kill
 *   switch (`convex/providerUsage.ts`), which every request reserves first;
 * - `SHOP_LIVE_CATALOGUE`: the temporary curation set (product and colourway
 *   ids, our categories, people's decisions, approved merchant domains; no
 *   provider titles, images, colours or offers). It is loaded into memory
 *   only: the persistent stores still refuse provider records.
 * If `SHOP_LIVE_PROVIDER` is set but anything else is missing or invalid, the
 * shop shows no products rather than falling back to samples.
 */

import { getAppEnvironment, getHostingPlatform } from "@/lib/app-environment";
import { getConvexServerSecret, isConvexConfigured, runMutation } from "@/lib/convex-server";
import { isShopPreviewEnabled } from "./access";
import type { ShopSources } from "./catalogue";
import { channel3Transport, createChannel3Provider } from "./channel3";
import { getFixtureStores } from "./fixture-store";
import { type FixtureScenario, createFixtureProvider } from "./provider";
import { createMemoryStores } from "./store/memory";
import { createConvexUsageGuard } from "./usage";

type Env = Record<string, string | undefined>;

export interface LiveCatalogue {
  version: 1;
  colourways: unknown[];
  decisions: unknown[];
  /** Merchant domains approved for this test (`offers.ts` merchant ids). */
  merchants: string[];
}

export type ShopMode = "fixtures" | "live" | "live-misconfigured";

export function shopMode(env: Env = process.env): ShopMode {
  if (env.SHOP_LIVE_PROVIDER !== "channel3") return "fixtures";
  const ready =
    isShopPreviewEnabled(env) &&
    getHostingPlatform(env) === "cloudflare" &&
    getAppEnvironment(env) === "preview" &&
    (env.CHANNEL3_API_KEY ?? "").trim().length >= 16 &&
    getConvexServerSecret(env) !== null &&
    Boolean(env.SHOP_LIVE_CATALOGUE);
  return ready ? "live" : "live-misconfigured";
}

const empty = () => createMemoryStores(undefined, { readOnly: true });

function liveStores(raw: string | undefined) {
  try {
    const parsed = JSON.parse(raw ?? "") as LiveCatalogue;
    if (parsed?.version !== 1 || !Array.isArray(parsed.merchants) || !parsed.merchants.every((m) => typeof m === "string")) return null;
    // The same rules as every store; only channel3 records, in memory only.
    const stores = createMemoryStores(
      { version: 1, colourways: parsed.colourways as never, decisions: parsed.decisions as never, history: [] },
      { policy: { storableProviders: ["channel3"] }, readOnly: true },
    );
    return { stores, merchants: parsed.merchants };
  } catch {
    return null;
  }
}

/** Data sources for one page request. Create per request: the live provider holds that request's responses. */
export function getShopSources({ scenario = "normal" }: { scenario?: FixtureScenario } = {}, env: Env = process.env): ShopSources & { mode: ShopMode } {
  const mode = shopMode(env);
  if (mode === "fixtures") return { provider: createFixtureProvider(scenario), ...getFixtureStores(), mode };

  const live = mode === "live" && isConvexConfigured(env) ? liveStores(env.SHOP_LIVE_CATALOGUE) : null;
  if (!live) {
    console.error("Live shop is not fully configured; showing no products.");
    const stores = empty();
    return { provider: createFixtureProvider("empty"), catalogue: stores.catalogue, curation: stores.curation, mode: "live-misconfigured" };
  }
  const serverSecret = getConvexServerSecret(env)!;
  const provider = createChannel3Provider({
    transport: channel3Transport(env.CHANNEL3_API_KEY!.trim()),
    usage: createConvexUsageGuard((ref, args) => runMutation(ref, { ...args, serverSecret } as never)),
    catalogue: live.stores.catalogue,
  });
  return { provider, catalogue: live.stores.catalogue, curation: live.stores.curation, approvedMerchants: live.merchants, mode };
}
