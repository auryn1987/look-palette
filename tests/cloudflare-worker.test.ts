import { describe, expect, it } from "vitest";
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
