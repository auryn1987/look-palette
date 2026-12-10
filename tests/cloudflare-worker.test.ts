import { describe, expect, it, vi } from "vitest";
import { applyResponsePolicy, HSTS, PAGE_CACHE_CONTROL } from "../worker/response-policy";

function respond(
  url: string,
  headers: Record<string, string>,
  { env = "production" as unknown, status = 200 } = {},
) {
  return applyResponsePolicy(new Request(url), new Response("body", { status, headers }), env);
}

describe("Cloudflare response policy", () => {
  it("serves prerendered pages with Vercel's revalidating cache header", () => {
    const res = respond("https://lookpalette.com/", { "cache-control": "s-maxage=31536000, stale-while-revalidate" });
    expect(res.headers.get("cache-control")).toBe(PAGE_CACHE_CONTROL);
  });

  it("leaves other cache headers alone", () => {
    const noStore = "private, no-cache, no-store, max-age=0, must-revalidate";
    expect(respond("https://lookpalette.com/shop/x", { "cache-control": noStore }).headers.get("cache-control")).toBe(noStore);
    const image = "public, max-age=14400, must-revalidate";
    expect(respond("https://lookpalette.com/_next/image", { "cache-control": image }).headers.get("cache-control")).toBe(image);
  });

  it("adds Vercel's HSTS header on HTTPS only", () => {
    expect(respond("https://lookpalette.com/", {}).headers.get("strict-transport-security")).toBe(HSTS);
    expect(respond("http://localhost:3200/", {}).headers.get("strict-transport-security")).toBeNull();
  });

  it("indexes production only", () => {
    expect(respond("https://lookpalette.com/", {}, { env: "production" }).headers.get("x-robots-tag")).toBeNull();
    for (const env of ["preview", undefined, "", "Production"]) {
      const res = applyResponsePolicy(new Request("https://x.workers.dev/"), new Response("body"), env);
      expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    }
  });

  it("keeps the shop's own noindex in production", () => {
    const res = respond("https://lookpalette.com/shop", { "x-robots-tag": "noindex, nofollow" }, { status: 404 });
    expect(res.headers.get("x-robots-tag")).toBe("noindex, nofollow");
    expect(res.status).toBe(404);
  });

  it("keeps redirects intact", () => {
    const res = respond("https://lookpalette.com/about/", { location: "/about" }, { status: 308 });
    expect(res.status).toBe(308);
    expect(res.headers.get("location")).toBe("/about");
  });
});

describe("scheduled newsletter reconciliation", () => {
  it("calls the reconcile route with the bearer token, and does nothing without one", async () => {
    const { reconcileRequest } = await import("../worker/scheduled");
    const token = "r".repeat(48);
    const request = reconcileRequest({ NEWSLETTER_RECONCILE_TOKEN: token })!;
    expect(request.method).toBe("POST");
    expect(new URL(request.url).pathname).toBe("/api/newsletter/reconcile");
    expect(request.headers.get("authorization")).toBe(`Bearer ${token}`);
    expect(request.headers.get("content-type")).toBe("application/json");
    expect(reconcileRequest({})).toBeNull();
    expect(reconcileRequest({ NEWSLETTER_RECONCILE_TOKEN: "short" })).toBeNull();
  });

  it("runs every 15 minutes on staging only; production has no Cron Trigger before the launch", async () => {
    const load = async (target: string) => {
      vi.resetModules();
      vi.stubEnv("LOOK_PALETTE_ENV", target);
      const { default: config } = await import("../cloudflare.config");
      return (config as unknown as { worker: { triggers?: unknown } }).worker;
    };
    expect((await load("preview")).triggers).toEqual([{ type: "scheduled", schedule: "*/15 * * * *" }]);
    expect(await load("production")).not.toHaveProperty("triggers");
    vi.unstubAllEnvs();
  });
});

describe("deploy workflows and the unlaunched newsletter", () => {
  it("smoke-tests staging as a preview (newsletter served) and production as not launched", async () => {
    const { readFileSync } = await import("node:fs");
    const read = (name: string) => readFileSync(new URL(`../.github/workflows/${name}`, import.meta.url), "utf8");
    expect(read("cloudflare-staging.yml")).toMatch(/SMOKE_EXPECT_NEWSLETTER_PREVIEW: "true"/);
    expect(read("cloudflare-production.yml")).not.toMatch(/SMOKE_EXPECT_NEWSLETTER_PREVIEW/);
  });
});
