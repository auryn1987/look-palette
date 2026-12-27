import { afterEach, describe, expect, it, vi } from "vitest";
import {
  getAppEnvironment,
  getConsentMode,
  getHostingPlatform,
  shouldLoadAnalytics,
} from "@/lib/app-environment";
import { resolveConvexTarget } from "@/lib/convex-server";
import { isShopPreviewEnabled } from "@/lib/shop/access";
import { checkBuildEnvironment, convexHostsFrom, findConvexUrls } from "../scripts/cloudflare-build.mjs";
import { checkWorkerTarget } from "../scripts/check-worker-target.mjs";
import { mkdtempSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

// Cloudflare has no VERCEL_ENV. These tests pin how LOOK_PALETTE_ENV and the
// Workers runtime decide the environment, and that staging can never reach
// the production Convex deployment.

const PROD_URL = "https://prod-example-123.convex.cloud";
const DEV_URL = "https://dev-example-456.convex.cloud";
const IN_WORKERS = true;
const OFF_WORKERS = false;

describe("getAppEnvironment on Cloudflare", () => {
  it("is production only for LOOK_PALETTE_ENV=production", () => {
    expect(getAppEnvironment({ LOOK_PALETTE_ENV: "production" }, IN_WORKERS)).toBe("production");
    expect(getAppEnvironment({ LOOK_PALETTE_ENV: "production" }, OFF_WORKERS)).toBe("production");
  });

  it("maps preview, and local only outside a deployed Worker", () => {
    expect(getAppEnvironment({ LOOK_PALETTE_ENV: "preview" }, IN_WORKERS)).toBe("preview");
    expect(getAppEnvironment({ LOOK_PALETTE_ENV: "local" }, OFF_WORKERS)).toBe("development");
    expect(getAppEnvironment({ LOOK_PALETTE_ENV: "local" }, IN_WORKERS)).toBe("preview");
  });

  it("fails closed to preview when the value is missing, unknown or malformed", () => {
    expect(getAppEnvironment({}, IN_WORKERS)).toBe("preview");
    for (const value of ["staging", "Production", "production ", "prod", "1", "true"]) {
      expect(getAppEnvironment({ LOOK_PALETTE_ENV: value }, IN_WORKERS)).toBe("preview");
    }
  });

  it("does not let VERCEL_ENV=production through when LOOK_PALETTE_ENV is also set", () => {
    expect(
      getAppEnvironment({ VERCEL: "1", VERCEL_ENV: "production", LOOK_PALETTE_ENV: "production" }, OFF_WORKERS),
    ).toBe("preview");
  });

  it("does not read VERCEL_ENV on Cloudflare", () => {
    expect(getHostingPlatform({ LOOK_PALETTE_ENV: "preview" }, IN_WORKERS)).toBe("cloudflare");
    expect(getHostingPlatform({}, IN_WORKERS)).toBe("cloudflare");
    expect(getHostingPlatform({}, OFF_WORKERS)).toBe("local");
  });

  it("is not the Workers runtime under Node (vitest)", () => {
    expect(getAppEnvironment({})).toBe("development");
  });
});

describe("Convex isolation on Cloudflare", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("staging uses CONVEX_PREVIEW_URL and never falls back to production", () => {
    expect(
      resolveConvexTarget({ LOOK_PALETTE_ENV: "preview", CONVEX_PREVIEW_URL: DEV_URL, CONVEX_PROD_URL: PROD_URL }),
    ).toEqual({ environment: "preview", url: DEV_URL });
    expect(resolveConvexTarget({ LOOK_PALETTE_ENV: "preview", CONVEX_PROD_URL: PROD_URL }).url).toBeNull();
    expect(
      resolveConvexTarget({ LOOK_PALETTE_ENV: "preview", NEXT_PUBLIC_CONVEX_URL: PROD_URL, CONVEX_URL: PROD_URL }).url,
    ).toBeNull();
  });

  it("refuses a staging URL equal to production", () => {
    const target = resolveConvexTarget({
      LOOK_PALETTE_ENV: "preview",
      CONVEX_PREVIEW_URL: `${PROD_URL}/`,
      CONVEX_PROD_URL: PROD_URL,
    });
    expect(target.url).toBeNull();
    expect(target.reason).toMatch(/Refusing/);
    expect(target.reason).not.toContain(PROD_URL);
  });

  it("production uses CONVEX_PROD_URL only", () => {
    expect(
      resolveConvexTarget({ LOOK_PALETTE_ENV: "production", CONVEX_PROD_URL: PROD_URL, CONVEX_PREVIEW_URL: DEV_URL }),
    ).toEqual({ environment: "production", url: PROD_URL });
    expect(resolveConvexTarget({ LOOK_PALETTE_ENV: "production", CONVEX_PREVIEW_URL: DEV_URL }).url).toBeNull();
  });

  it("a deployed Worker without LOOK_PALETTE_ENV never resolves production Convex", () => {
    vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
    expect(resolveConvexTarget({ CONVEX_PROD_URL: PROD_URL }).url).toBeNull();
    expect(resolveConvexTarget({ CONVEX_PROD_URL: PROD_URL, CONVEX_URL: DEV_URL }).url).toBeNull();
    expect(resolveConvexTarget({ CONVEX_PREVIEW_URL: DEV_URL }).url).toBe(DEV_URL);
  });
});

describe("shop preview on Cloudflare", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("is on only for preview with the explicit flag", () => {
    expect(isShopPreviewEnabled({ LOOK_PALETTE_ENV: "preview", LOOK_PALETTE_SHOP_PREVIEW: "1" })).toBe(true);
    expect(isShopPreviewEnabled({ LOOK_PALETTE_ENV: "preview" })).toBe(false);
  });

  it("is off in production and for any other value, with or without the flag", () => {
    const flag = { LOOK_PALETTE_SHOP_PREVIEW: "1" };
    for (const value of ["production", "local", "staging", "Preview"]) {
      expect(isShopPreviewEnabled({ LOOK_PALETTE_ENV: value, ...flag })).toBe(false);
    }
  });

  it("is off in a Worker without LOOK_PALETTE_ENV, even with the flag", () => {
    vi.stubGlobal("navigator", { userAgent: "Cloudflare-Workers" });
    expect(isShopPreviewEnabled({ LOOK_PALETTE_SHOP_PREVIEW: "1" })).toBe(false);
  });

  it("cannot be switched on by mixing Vercel and Cloudflare variables", () => {
    expect(
      isShopPreviewEnabled({ VERCEL: "1", VERCEL_ENV: "preview", LOOK_PALETTE_ENV: "production", LOOK_PALETTE_SHOP_PREVIEW: "1" }),
    ).toBe(false);
  });
});

describe("analytics on Cloudflare", () => {
  it("are live in production and inert on staging", () => {
    expect(getConsentMode({ LOOK_PALETTE_ENV: "production" })).toBe("live");
    expect(getConsentMode({ LOOK_PALETTE_ENV: "production" }, true)).toBe("off");
    expect(shouldLoadAnalytics({ LOOK_PALETTE_ENV: "production" })).toBe(true);
    expect(getConsentMode({ LOOK_PALETTE_ENV: "preview" })).toBe("inert");
    expect(shouldLoadAnalytics({ LOOK_PALETTE_ENV: "preview" })).toBe(false);
  });

  it("never use the e2e mock vendors", () => {
    const mock = { LOOK_PALETTE_E2E_MOCK_ANALYTICS: "1" };
    expect(getConsentMode({ LOOK_PALETTE_ENV: "local", ...mock })).toBe("off");
    expect(getConsentMode({ LOOK_PALETTE_ENV: "preview", ...mock })).toBe("inert");
    expect(getConsentMode({ LOOK_PALETTE_ENV: "production", ...mock })).toBe("live");
  });
});

describe("Cloudflare Worker configuration", () => {
  async function loadConfig(env: Record<string, string>) {
    vi.resetModules();
    vi.stubEnv("LOOK_PALETTE_ENV", "");
    vi.stubEnv("LOOK_PALETTE_SHOP_PREVIEW", "");
    for (const [key, value] of Object.entries(env)) vi.stubEnv(key, value);
    const { default: config } = await import("../cloudflare.config");
    return (config as unknown as { worker: Record<string, unknown> }).worker as {
      name: string;
      workersDev: boolean;
      env: Record<string, { type: string; value?: string }>;
    };
  }

  it("staging is a separate Worker with only the dev Convex secret", async () => {
    const worker = await loadConfig({ LOOK_PALETTE_ENV: "preview" });
    expect(worker.name).toBe("look-palette-staging");
    expect(worker.workersDev).toBe(true);
    expect(worker.env.LOOK_PALETTE_ENV).toEqual({ type: "text", value: "preview" });
    expect(worker.env.CONVEX_PREVIEW_URL).toEqual({ type: "secret" });
    expect(worker.env).not.toHaveProperty("CONVEX_PROD_URL");
    expect(worker.env).not.toHaveProperty("LOOK_PALETTE_SHOP_PREVIEW");
  });

  it("staging exposes the shop only when the build opts in", async () => {
    const worker = await loadConfig({ LOOK_PALETTE_ENV: "preview", LOOK_PALETTE_SHOP_PREVIEW: "1" });
    expect(worker.env.LOOK_PALETTE_SHOP_PREVIEW).toEqual({ type: "text", value: "1" });
  });

  it("production has only the production Convex secret, no shop and no workers.dev", async () => {
    const worker = await loadConfig({ LOOK_PALETTE_ENV: "production", LOOK_PALETTE_SHOP_PREVIEW: "1" });
    expect(worker.name).toBe("look-palette");
    expect(worker.workersDev).toBe(false);
    expect(worker.env.LOOK_PALETTE_ENV).toEqual({ type: "text", value: "production" });
    expect(worker.env.CONVEX_PROD_URL).toEqual({ type: "secret" });
    expect(worker.env).not.toHaveProperty("CONVEX_PREVIEW_URL");
    expect(worker.env).not.toHaveProperty("LOOK_PALETTE_SHOP_PREVIEW");
    expect(worker).not.toHaveProperty("domains");
    expect(worker).not.toHaveProperty("routes");
  });

  it("caps CPU per request on both Workers", async () => {
    for (const value of ["production", "preview"]) {
      const worker = (await loadConfig({ LOOK_PALETTE_ENV: value })) as unknown as { limits?: { cpuMs?: number } };
      expect(worker.limits).toEqual({ cpuMs: 300 });
    }
  });

  it("keeps request logs and traces off, and query strings out of logs", async () => {
    for (const value of ["production", "preview"]) {
      const worker = (await loadConfig({ LOOK_PALETTE_ENV: value })) as unknown as {
        observability: {
          enabled: boolean;
          redactQueryString: boolean;
          logs: { invocationLogs: boolean };
          traces?: unknown;
        };
        logpush?: unknown;
        tailConsumers?: unknown;
      };
      expect(worker.observability.logs.invocationLogs).toBe(false);
      expect(worker.observability.redactQueryString).toBe(true);
      expect(worker.observability.traces).toBeUndefined();
      expect(worker.logpush).toBeUndefined();
      expect(worker.tailConsumers).toBeUndefined();
    }
  });

  it("serves every public/ file as a static asset, and pages through the Worker", async () => {
    const { PUBLIC_ASSET_PATHS } = await import("../cloudflare.config");
    const entries = readdirSync(path.join(process.cwd(), "public"), { withFileTypes: true })
      .filter((entry) => !entry.name.startsWith("."))
      .map((entry) => (entry.isDirectory() ? `/${entry.name}/*` : `/${entry.name}`))
      .sort();
    expect([...PUBLIC_ASSET_PATHS].sort()).toEqual(entries);

    const worker = (await loadConfig({ LOOK_PALETTE_ENV: "preview" })) as unknown as {
      assets: { runWorkerFirst: string[] };
    };
    expect(worker.assets.runWorkerFirst[0]).toBe("/*");
    expect(worker.assets.runWorkerFirst).not.toContain("!/_vinext/*");
  });

  it("anything that is not production is the staging Worker", async () => {
    for (const value of ["", "staging", "Production"]) {
      const worker = await loadConfig({ LOOK_PALETTE_ENV: value });
      expect(worker.name).toBe("look-palette-staging");
      expect(worker.env).not.toHaveProperty("CONVEX_PROD_URL");
    }
  });
});

describe("Cloudflare build guard", () => {
  const none = () => false;

  it("accepts production and preview from a clean checkout", () => {
    expect(checkBuildEnvironment({ LOOK_PALETTE_ENV: "production" }, { fileExists: none })).toEqual([]);
    expect(
      checkBuildEnvironment({ LOOK_PALETTE_ENV: "preview", LOOK_PALETTE_SHOP_PREVIEW: "1" }, { fileExists: none }),
    ).toEqual([]);
  });

  it("refuses a missing or unknown target", () => {
    expect(checkBuildEnvironment({}, { fileExists: none })).toHaveLength(1);
    expect(checkBuildEnvironment({ LOOK_PALETTE_ENV: "local" }, { fileExists: none })).toHaveLength(1);
    expect(checkBuildEnvironment({ LOOK_PALETTE_ENV: "staging" }, { fileExists: none })).toHaveLength(1);
  });

  it("refuses Vercel variables, the analytics mock and a production shop", () => {
    const problems = checkBuildEnvironment(
      {
        LOOK_PALETTE_ENV: "production",
        VERCEL: "1",
        LOOK_PALETTE_E2E_MOCK_ANALYTICS: "1",
        LOOK_PALETTE_SHOP_PREVIEW: "1",
      },
      { fileExists: none },
    );
    expect(problems).toHaveLength(3);
  });

  it("refuses local dotenv files, which hold CONVEX_PROD_URL", () => {
    const problems = checkBuildEnvironment(
      { LOOK_PALETTE_ENV: "preview" },
      { root: "/repo", fileExists: (file: unknown) => file === path.join("/repo", ".env.local") },
    );
    expect(problems).toEqual([expect.stringContaining(".env.local")]);
  });

  it("collects the hosts of Convex URLs in the build environment", () => {
    expect(convexHostsFrom({ CONVEX_PROD_URL: `${PROD_URL}/`, CONVEX_PREVIEW_URL: " not a url " })).toEqual([
      "prod-example-123.convex.cloud",
    ]);
  });

  it("finds a Convex URL anywhere in the build output", () => {
    const dir = mkdtempSync(path.join(tmpdir(), "cf-output-"));
    mkdirSync(path.join(dir, "assets"));
    writeFileSync(path.join(dir, "assets", "clean.js"), "fetch('/api/subscribe')");
    // The convex package's own sources, embedded in the server source maps.
    writeFileSync(
      path.join(dir, "assets", "convex.js.map"),
      'if (url.endsWith(".convex.site")) {} // e.g. https://small-mouse-123.convex.cloud',
    );
    writeFileSync(path.join(dir, "assets", "server.js"), 'if (url.endsWith(".convex.site")) {}');
    expect(findConvexUrls(dir)).toEqual([]);
    expect(findConvexUrls(dir, ["custom.example.com"])).toEqual([]);
    writeFileSync(path.join(dir, "assets", "known.js"), 'const u = "https://custom.example.com"');
    expect(findConvexUrls(dir, ["custom.example.com"])).toEqual([expect.stringContaining("known.js")]);
    writeFileSync(path.join(dir, "assets", "leak.js"), `const u = "${PROD_URL}"`);
    expect(findConvexUrls(dir)).toEqual([expect.stringContaining("leak.js")]);
    writeFileSync(path.join(dir, "assets", "regional.html"), "https://brave-otter-42.ap-southeast-2.convex.cloud");
    expect(findConvexUrls(dir)).toContainEqual(expect.stringContaining("regional.html"));
  });
});

describe("Cloudflare deploy target guard", () => {
  it("accepts a single Worker with the expected name and no hostnames", () => {
    expect(checkWorkerTarget([{ name: "look-palette" }], "look-palette")).toEqual([]);
    expect(checkWorkerTarget([{ name: "look-palette-staging", routes: null }], "look-palette-staging")).toEqual([]);
  });

  it("refuses another Worker, including one built for the other environment", () => {
    expect(checkWorkerTarget([{ name: "look-palette-staging" }], "look-palette")).toHaveLength(1);
    expect(checkWorkerTarget([{ name: "look-palette" }], "look-palette-staging")).toHaveLength(1);
    expect(checkWorkerTarget([{ name: "ozzy-office" }], "look-palette")).toHaveLength(1);
  });

  it("refuses unknown targets, zero or several Workers, and declared hostnames", () => {
    expect(checkWorkerTarget([{ name: "ozzy-office" }], "ozzy-office")).toHaveLength(1);
    expect(checkWorkerTarget([], "look-palette")).toHaveLength(1);
    expect(checkWorkerTarget([{ name: "look-palette" }, { name: "look-palette" }], "look-palette")).toHaveLength(1);
    expect(checkWorkerTarget([{ name: "look-palette", routes: [{ pattern: "lookpalette.com/*" }] }], "look-palette")).toHaveLength(1);
    expect(checkWorkerTarget([{ name: "look-palette", domains: ["lookpalette.com"] }], "look-palette")).toHaveLength(1);
  });
});
