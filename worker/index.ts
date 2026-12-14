// Cloudflare Worker entry. It runs vinext's request handler unchanged and
// then aligns a few response headers with what Vercel serves today (see
// docs/CLOUDFLARE.md, "Behavioural differences").
import handler from "vinext/server/fetch-handler";
import { applyResponsePolicy } from "./response-policy";
import { reconcileRequest } from "./scheduled";
import { shopAccess } from "./shop-access";

export * from "vinext/server/fetch-handler";

type ExecutionContext = { waitUntil(promise: Promise<unknown>): void };

type FetchHandler = {
  fetch(request: Request, env: Record<string, unknown>, ctx: unknown): Promise<Response>;
};

type Worker = FetchHandler & {
  scheduled(controller: unknown, env: Record<string, unknown>, ctx: ExecutionContext): Promise<void>;
};

const vinext = handler as unknown as FetchHandler;

const worker: Worker = {
  async fetch(request, env, ctx) {
    // Staging: the shop is only for holders of the access cookie.
    const response = (await shopAccess(request, env)) ?? (await vinext.fetch(request, env, ctx));
    return applyResponsePolicy(request, response, env.LOOK_PALETTE_ENV);
  },
  // Newsletter reconciliation, once a Cron Trigger is configured (none yet).
  async scheduled(_controller, env, ctx) {
    const request = reconcileRequest(env);
    if (!request) return;
    const response = await vinext.fetch(request, env, ctx);
    if (!response.ok) console.error("Scheduled newsletter reconciliation failed:", response.status);
  },
};

export default worker;
