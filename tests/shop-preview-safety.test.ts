import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import sitemap from "@/app/sitemap";
import nextConfig from "../next.config";
import { isShopPreviewEnabled } from "@/lib/shop/access";
import { fixtureProducts } from "@/lib/shop/fixtures";
import { syntheticOffer } from "@/lib/shop/provider";

const root = path.resolve(import.meta.dirname, "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const full = path.join(dir, name);
    return statSync(full).isDirectory() ? files(full) : [full];
  });
}

describe("Shop Your Palette stays a preview", () => {
  it("is off in production and on everywhere else", () => {
    expect(isShopPreviewEnabled({ VERCEL: "1", VERCEL_ENV: "production" })).toBe(false);
    expect(isShopPreviewEnabled({ VERCEL: "1", VERCEL_ENV: "preview" })).toBe(true);
    expect(isShopPreviewEnabled({ VERCEL: "1" })).toBe(true);
    expect(isShopPreviewEnabled({})).toBe(true);
  });

  it("every shop page and layout checks the gate and 404s", () => {
    const routes = files(path.join(root, "src/app/shop")).filter((f) => /\/(page|layout)\.tsx$/.test(f));
    expect(routes.length).toBeGreaterThanOrEqual(4);
    for (const file of routes) {
      const source = readFileSync(file, "utf8");
      expect(source, path.relative(root, file)).toMatch(/if \(!isShopPreviewEnabled\(\)\) notFound\(\);/);
    }
  });

  it("is noindex by metadata and by header, and absent from the sitemap", async () => {
    const layout = readFileSync(path.join(root, "src/app/shop/layout.tsx"), "utf8");
    expect(layout).toMatch(/robots: \{ index: false, follow: false \}/);

    const headers = await nextConfig.headers!();
    for (const source of ["/shop", "/shop/:path*"]) {
      const rule = headers.find((h) => h.source === source);
      expect(rule?.headers).toContainEqual({ key: "X-Robots-Tag", value: "noindex, nofollow" });
    }

    const urls = (await sitemap()).map((entry) => entry.url);
    expect(urls.some((url) => url.includes("/shop"))).toBe(false);
  });

  it("has no live provider: no Channel3 hosts, keys or requests in the app", () => {
    for (const file of files(path.join(root, "src"))) {
      const source = readFileSync(file, "utf8");
      expect(source, path.relative(root, file)).not.toMatch(/trychannel3|channel3\.ai|CHANNEL3_/i);
    }
  });

  it("labels every fixture as synthetic and never gives it a retailer link", () => {
    for (const product of fixtureProducts) {
      expect(product.synthetic).toBe(true);
      expect(product.title).toMatch(/^Sample /);
      expect(product.brand).toBe("Sample Brand");
      for (const variant of product.variants) {
        const offer = syntheticOffer(variant.id);
        expect(offer.synthetic).toBe(true);
        expect(offer.destination).toBeNull();
        expect(offer.merchant).toMatch(/^Sample Retailer /);
      }
    }
  });
});
