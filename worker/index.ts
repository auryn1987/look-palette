// Cloudflare Worker entry. It runs vinext's request handler unchanged and
// then aligns a few response headers with what Vercel serves today (see
// docs/CLOUDFLARE.md, "Behavioural differences").
import handler from "vinext/server/fetch-handler";
import { applyResponsePolicy } from "./response-policy";

export * from "vinext/server/fetch-handler";

type FetchHandler = {
  fetch(request: Request, env: Record<string, unknown>, ctx: unknown): Promise<Response>;
};

const vinext = handler as unknown as FetchHandler;

const worker: FetchHandler = {
  async fetch(request, env, ctx) {
    const response = await vinext.fetch(request, env, ctx);
    return applyResponsePolicy(request, response, env.LOOK_PALETTE_ENV);
  },
};

export default worker;
