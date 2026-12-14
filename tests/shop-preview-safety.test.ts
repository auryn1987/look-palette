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
  describe("access guard (allow-list, fails closed)", () => {
    const flag = { LOOK_PALETTE_SHOP_PREVIEW: "1" };

    it("is off in production, even with the local opt-in", () => {
      expect(isShopPreviewEnabled({ VERCEL: "1", VERCEL_ENV: "production" })).toBe(false);
      expect(isShopPreviewEnabled({ VERCEL: "1", VERCEL_ENV: "production", ...flag })).toBe(false);
    });

    it("is on for Vercel previews only", () => {
      expect(isShopPreviewEnabled({ VERCEL: "1", VERCEL_ENV: "preview" })).toBe(true);
      expect(isShopPreviewEnabled({ VERCEL: "1", VERCEL_ENV: "development" })).toBe(false);
    });

    it("is off on Vercel when the environment is missing, unknown or malformed", () => {
      for (const VERCEL_ENV of [undefined, "", "staging", "Preview", "PREVIEW", " preview", "preview ", "prod"]) {
        expect(isShopPreviewEnabled({ VERCEL: "1", VERCEL_ENV }), `VERCEL_ENV=${VERCEL_ENV}`).toBe(false);
        expect(isShopPreviewEnabled({ VERCEL: "1", VERCEL_ENV, ...flag }), `VERCEL_ENV=${VERCEL_ENV} + flag`).toBe(false);
      }
      // A Vercel variable without VERCEL=1 is not a recognised deployment.
      expect(isShopPreviewEnabled({ VERCEL_ENV: "preview" })).toBe(false);
      expect(isShopPreviewEnabled({ VERCEL_ENV: "preview", ...flag })).toBe(false);
      expect(isShopPreviewEnabled({ VERCEL: "true", VERCEL_ENV: "preview" })).toBe(false);
    });

    it("is off locally unless explicitly opted in", () => {
      expect(isShopPreviewEnabled({})).toBe(false);
      expect(isShopPreviewEnabled({ VERCEL: "", VERCEL_ENV: "" })).toBe(false);
      expect(isShopPreviewEnabled({ NODE_ENV: "development" })).toBe(false);
      for (const value of ["true", "yes", "0", "", " 1"]) {
        expect(isShopPreviewEnabled({ LOOK_PALETTE_SHOP_PREVIEW: value }), `flag=${value}`).toBe(false);
      }
      expect(isShopPreviewEnabled(flag)).toBe(true);
      expect(isShopPreviewEnabled({ VERCEL: "", VERCEL_ENV: "", ...flag })).toBe(true);
    });

    it("opts in only for local test builds, the Playwright server and CI smoke, never the production build", () => {
      const pkg = JSON.parse(readFileSync(path.join(root, "package.json"), "utf8")) as { scripts: Record<string, string> };
      expect(pkg.scripts["build:e2e"]).toMatch(/LOOK_PALETTE_SHOP_PREVIEW=1/);
      expect(pkg.scripts.build).not.toMatch(/SHOP_PREVIEW/);
      expect(readFileSync(path.join(root, "playwright.config.ts"), "utf8")).toMatch(/LOOK_PALETTE_SHOP_PREVIEW: "1"/);
      expect(readFileSync(path.join(root, "vercel.json"), "utf8")).not.toMatch(/SHOP_PREVIEW/);
    });
  });

  it("every shop page and layout checks the gate and 404s", () => {
    const routes = files(path.join(root, "src/app/shop")).filter((f) => /\/(page|layout)\.tsx$/.test(f));
    expect(routes.length).toBeGreaterThanOrEqual(4);
    for (const file of routes) {
      const source = readFileSync(file, "utf8");
      expect(source, path.relative(root, file)).toMatch(/if \(!isShopPreviewEnabled\(\)\) notFound\(\);/);
    }
  });

  it("gates metadata as well, so a production 404 carries no shop titles", () => {
    const routes = files(path.join(root, "src/app/shop")).filter((f) => /\/(page|layout)\.tsx$/.test(f));
    for (const file of routes) {
      const source = readFileSync(file, "utf8");
      expect(source, path.relative(root, file)).not.toMatch(/export const metadata/);
      expect(source, path.relative(root, file)).toMatch(/export (async )?function generateMetadata[\s\S]*?isShopPreviewEnabled\(\)/);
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

  // channel3.ts is the provider; sources.ts is the one place that may
  // switch it on (live staging only, tests/shop-live-staging.test.ts).
  const channel3Modules = ["src/lib/shop/channel3.ts", "src/lib/shop/sources.ts"];

  it("keeps Channel3 hosts and keys in the provider and its single entry point", () => {
    for (const file of files(path.join(root, "src"))) {
      const relative = path.relative(root, file);
      if (channel3Modules.includes(relative)) continue;
      expect(readFileSync(file, "utf8"), relative).not.toMatch(/trychannel3|channel3\.ai|CHANNEL3_/i);
    }
  });

  it("creates the Channel3 provider only through sources.ts, which reads no user id", () => {
    for (const file of files(path.join(root, "src"))) {
      const relative = path.relative(root, file);
      if (channel3Modules.includes(relative)) continue;
      expect(readFileSync(file, "utf8"), relative).not.toMatch(/shop\/channel3["']|\.\/channel3["']/);
    }
    const provider = readFileSync(path.join(root, "src/lib/shop/channel3.ts"), "utf8");
    expect(provider).not.toMatch(/process\.env|import\.meta\.env|x-user-id["']\s*:/i);
    for (const file of channel3Modules) expect(readFileSync(path.join(root, file), "utf8")).not.toMatch(/["']use client["']/);
  });

  it("never enables retailer links on any page before launch", () => {
    for (const file of files(path.join(root, "src"))) {
      expect(readFileSync(file, "utf8"), path.relative(root, file)).not.toMatch(/linksEnabled(=\{true\}|\s*:\s*true|\s*\/>)/);
    }
  });

  it("keeps extended garment matching off: nothing outside the matcher and evaluation selects it", () => {
    const allowed = ["src/lib/shop/colour-match.ts", "src/lib/shop/garment-references.ts", "src/lib/shop/evaluation/"];
    for (const file of files(path.join(root, "src"))) {
      const relative = path.relative(root, file);
      if (allowed.some((prefix) => relative.startsWith(prefix))) continue;
      const source = readFileSync(file, "utf8");
      expect(source, relative).not.toMatch(/references:\s*["']extended["']|garmentReferences/);
    }
    const matcher = readFileSync(path.join(root, "src/lib/shop/colour-match.ts"), "utf8");
    expect(matcher).toMatch(/options\.references \?\? "display"/);
  });

  it("keeps the matching engine out of customer-facing pages: only human curation publishes", () => {
    for (const dir of ["src/app/shop", "src/components/shop"]) {
      for (const file of files(path.join(root, dir))) {
        const source = readFileSync(file, "utf8");
        expect(source, path.relative(root, file)).not.toMatch(/colour-match|matchVariant|suitableVariants|seasonSuggestions/);
      }
    }
    const catalogue = readFileSync(path.join(root, "src/lib/shop/catalogue.ts"), "utf8");
    expect(catalogue).not.toMatch(/from "\.\/colour-match"/);
    expect(catalogue).toMatch(/isApprovedFor/);
  });

  it("labels every fixture as synthetic and never gives it a retailer link", () => {
    for (const product of fixtureProducts) {
      expect(product.synthetic).toBe(true);
      expect(product.title).toMatch(/^Sample /);
      expect(product.brand).toBe("Sample Brand");
      for (const variant of product.variants) {
        const offer = syntheticOffer(variant);
        expect(offer.synthetic).toBe(true);
        expect(offer.destination).toBeNull();
        expect(offer.merchant).toMatch(/^Sample (Retailer|Resale|Unapproved)/);
      }
    }
  });
});
