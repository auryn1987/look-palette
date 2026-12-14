import { describe, expect, it, vi } from "vitest";
import { mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { applyResponsePolicy, HSTS, PAGE_CACHE_CONTROL } from "../worker/response-policy";
import { SECURITY_HEADERS, STAGING_CSP_REPORT_ONLY, staticAssetHeadersFile } from "../worker/security-headers.mjs";
import { addStaticAssetHeaders } from "../scripts/cloudflare-build.mjs";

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

  // T14.6 (owner decision D8): low-risk headers everywhere; CSP report-only on staging.
  const responses = [
    ["page", "https://lookpalette.com/", { "content-type": "text/html" }, 200],
    ["API answer", "https://lookpalette.com/api/subscribe", { "content-type": "application/json" }, 429],
    ["not found", "https://lookpalette.com/missing", { "content-type": "text/html" }, 404],
    ["redirect", "https://lookpalette.com/about/", { location: "/about" }, 308],
    ["server error", "https://lookpalette.com/api/contact", { "content-type": "application/json" }, 500],
  ] as const;

  it.each(responses)("adds the security headers to a %s", (_kind, url, headers, status) => {
    for (const env of ["production", "preview"]) {
      const res = respond(url, headers, { env, status });
      for (const [name, value] of Object.entries(SECURITY_HEADERS)) expect(res.headers.get(name)).toBe(value);
      expect(res.status).toBe(status);
    }
  });

  it("sends the report-only CSP outside production, and no CSP at all in production", () => {
    for (const [, url, headers, status] of responses) {
      const production = respond(url, headers, { env: "production", status });
      expect(production.headers.get("content-security-policy")).toBeNull();
      expect(production.headers.get("content-security-policy-report-only")).toBeNull();

      // Anything but an explicit production setting is treated as staging.
      for (const env of ["preview", ""]) {
        const staging = respond(url, headers, { env, status });
        expect(staging.headers.get("content-security-policy-report-only")).toBe(STAGING_CSP_REPORT_ONLY);
        expect(staging.headers.get("content-security-policy")).toBeNull();
      }
    }
  });

  it("replaces a weaker security header set upstream", () => {
    const res = respond("https://lookpalette.com/", { "referrer-policy": "unsafe-url", "x-frame-options": "ALLOWALL" });
    expect(res.headers.get("referrer-policy")).toBe("strict-origin-when-cross-origin");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
  });

  it("keeps the report-only policy to this site's own resources", () => {
    expect(STAGING_CSP_REPORT_ONLY).toContain("default-src 'self'");
    expect(STAGING_CSP_REPORT_ONLY).toContain("object-src 'none'");
    expect(STAGING_CSP_REPORT_ONLY).toContain("frame-ancestors 'none'");
    expect(STAGING_CSP_REPORT_ONLY).not.toMatch(/https?:|\*|unsafe-eval|report-uri|report-to/);
  });
});

describe("static asset headers (_headers)", () => {
  const vinextRules = "# Cache content-hashed assets immutably (generated by vinext)\n/_next/static/*\n  Cache-Control: public, max-age=31536000, immutable\n";

  it("adds the security headers for every static file and keeps vinext's rules", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "cf-assets-"));
    writeFileSync(path.join(dir, "_headers"), vinextRules);
    addStaticAssetHeaders(dir);
    addStaticAssetHeaders(dir);
    const file = readFileSync(path.join(dir, "_headers"), "utf8");
    expect(file.startsWith(vinextRules)).toBe(true);
    expect(file.split(staticAssetHeadersFile()).length).toBe(2);
    expect(file).toContain("\n/*\n");
    for (const [name, value] of Object.entries(SECURITY_HEADERS)) expect(file).toContain(`  ${name}: ${value}\n`);
    expect(file).not.toMatch(/content-security-policy/i);
  });

  it("creates the file when vinext wrote none", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "cf-assets-"));
    addStaticAssetHeaders(dir);
    expect(readFileSync(path.join(dir, "_headers"), "utf8")).toBe(staticAssetHeadersFile());
  });

  it("refuses to run without an assets directory", () => {
    expect(() => addStaticAssetHeaders(path.join(tmpdir(), "no-such-assets-dir"))).toThrow(/No static assets/);
  });

  it("stays within Cloudflare's limits (100 rules, 2,000 characters a line)", () => {
    for (const line of staticAssetHeadersFile().split("\n")) expect(line.length).toBeLessThan(2000);
  });
});

