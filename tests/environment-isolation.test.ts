import { describe, expect, it } from "vitest";
import { analyticsSuspended, getAppEnvironment, shouldLoadAnalytics } from "@/lib/app-environment";
import { getConvexUrl, resolveConvexTarget } from "@/lib/convex-server";

const PROD_URL = "https://prod-example-123.convex.cloud";
const PREVIEW_URL = "https://preview-example-456.convex.cloud";
const LOCAL_URL = "http://127.0.0.1:3210";

describe("getAppEnvironment", () => {
  it("maps Vercel environments", () => {
    expect(getAppEnvironment({ VERCEL: "1", VERCEL_ENV: "production" })).toBe(
      "production",
    );
    expect(getAppEnvironment({ VERCEL: "1", VERCEL_ENV: "preview" })).toBe(
      "preview",
    );
    expect(getAppEnvironment({ VERCEL: "1", VERCEL_ENV: "development" })).toBe(
      "development",
    );
  });

  it("treats Vercel without a recognised VERCEL_ENV as preview", () => {
    expect(getAppEnvironment({ VERCEL: "1" })).toBe("preview");
    expect(getAppEnvironment({ VERCEL: "1", VERCEL_ENV: "staging" })).toBe(
      "preview",
    );
  });

  it("treats anything off Vercel as development", () => {
    expect(getAppEnvironment({})).toBe("development");
  });
});

describe("shouldLoadAnalytics", () => {
  it("is suspended everywhere until consent management ships", () => {
    expect(analyticsSuspended).toBe(true);
    expect(shouldLoadAnalytics({ VERCEL: "1", VERCEL_ENV: "production" })).toBe(
      false,
    );
  });

  it("only loads analytics on production once restored", () => {
    expect(shouldLoadAnalytics({ VERCEL: "1", VERCEL_ENV: "production" }, false)).toBe(
      true,
    );
    expect(shouldLoadAnalytics({ VERCEL: "1", VERCEL_ENV: "preview" }, false)).toBe(
      false,
    );
    expect(shouldLoadAnalytics({ VERCEL: "1", VERCEL_ENV: "preview" })).toBe(
      false,
    );
    expect(shouldLoadAnalytics({ VERCEL: "1" })).toBe(false);
    expect(shouldLoadAnalytics({})).toBe(false);
  });
});

describe("resolveConvexTarget", () => {
  it("uses CONVEX_PROD_URL in production", () => {
    expect(
      getConvexUrl({
        VERCEL: "1",
        VERCEL_ENV: "production",
        CONVEX_PROD_URL: `${PROD_URL}/`,
        CONVEX_PREVIEW_URL: PREVIEW_URL,
      }),
    ).toBe(PROD_URL);
  });

  it("has no backend in production without CONVEX_PROD_URL", () => {
    expect(
      resolveConvexTarget({
        VERCEL: "1",
        VERCEL_ENV: "production",
        CONVEX_URL: PREVIEW_URL,
      }),
    ).toMatchObject({ url: null, reason: "CONVEX_PROD_URL is not set." });
  });

  it("never falls back to CONVEX_PROD_URL in preview", () => {
    const target = resolveConvexTarget({
      VERCEL: "1",
      VERCEL_ENV: "preview",
      CONVEX_PROD_URL: PROD_URL,
      CONVEX_URL: PROD_URL,
      NEXT_PUBLIC_CONVEX_URL: PROD_URL,
    });

    expect(target).toEqual({
      environment: "preview",
      url: null,
      reason: "CONVEX_PREVIEW_URL is not set.",
    });
  });

  it("uses CONVEX_PREVIEW_URL in preview", () => {
    expect(
      getConvexUrl({
        VERCEL: "1",
        VERCEL_ENV: "preview",
        CONVEX_PROD_URL: PROD_URL,
        CONVEX_PREVIEW_URL: PREVIEW_URL,
      }),
    ).toBe(PREVIEW_URL);
  });

  it("refuses a preview URL that points at production", () => {
    const target = resolveConvexTarget({
      VERCEL: "1",
      VERCEL_ENV: "preview",
      CONVEX_PROD_URL: PROD_URL,
      CONVEX_PREVIEW_URL: ` ${PROD_URL}// `,
    });

    expect(target.url).toBeNull();
    expect(target.reason).toMatch(/Refusing to use the production/);
    expect(target.reason).not.toContain(PROD_URL);
  });

  it("fails closed on Vercel without VERCEL_ENV", () => {
    expect(getConvexUrl({ VERCEL: "1", CONVEX_PROD_URL: PROD_URL })).toBeNull();
  });

  it("uses local URLs in development", () => {
    expect(getConvexUrl({ NEXT_PUBLIC_CONVEX_URL: LOCAL_URL })).toBe(LOCAL_URL);
    expect(
      getConvexUrl({ CONVEX_URL: PREVIEW_URL, NEXT_PUBLIC_CONVEX_URL: LOCAL_URL }),
    ).toBe(PREVIEW_URL);
  });

  it("refuses the production URL in development", () => {
    expect(
      getConvexUrl({ CONVEX_PROD_URL: PROD_URL, CONVEX_URL: PROD_URL }),
    ).toBeNull();
  });

  it("has no backend in development without configuration", () => {
    expect(getConvexUrl({ CONVEX_PROD_URL: PROD_URL })).toBeNull();
  });
});
