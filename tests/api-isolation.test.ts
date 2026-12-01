import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const convex = vi.hoisted(() => ({
  clientUrls: [] as string[],
  mutation: vi.fn(),
}));

vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    constructor(url: string) {
      convex.clientUrls.push(url);
    }

    mutation = convex.mutation;
  },
}));

import { POST as contactPost } from "@/app/api/contact/route";
import { POST as subscribePost } from "@/app/api/subscribe/route";

const PROD_URL = "https://prod-example-123.convex.cloud";
const PREVIEW_URL = "https://preview-example-456.convex.cloud";

let requestCount = 0;

function jsonRequest(path: string, body: unknown) {
  requestCount += 1;

  return new NextRequest(`http://localhost${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      // A unique client per request so the in-memory rate limit never applies.
      "x-forwarded-for": `203.0.113.${requestCount}`,
    },
    body: JSON.stringify(body),
  });
}

const routes = [
  {
    name: "/api/subscribe",
    post: subscribePost,
    request: () =>
      jsonRequest("/api/subscribe", {
        email: "preview-check@example.com",
        source: "test",
      }),
  },
  {
    name: "/api/contact",
    post: contactPost,
    request: () =>
      jsonRequest("/api/contact", {
        firstName: "Preview",
        lastName: "Check",
        email: "preview-check@example.com",
        message: "Environment isolation test message.",
      }),
  },
] as const;

function stubEnvironment(env: Record<string, string | undefined>) {
  for (const name of [
    "VERCEL",
    "VERCEL_ENV",
    "CONVEX_PROD_URL",
    "CONVEX_PREVIEW_URL",
    "CONVEX_URL",
    "NEXT_PUBLIC_CONVEX_URL",
  ]) {
    vi.stubEnv(name, env[name]);
  }
}

beforeEach(() => {
  convex.clientUrls.length = 0;
  convex.mutation.mockReset();
  convex.mutation.mockResolvedValue({ alreadySubscribed: false });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  vi.spyOn(console, "error").mockImplementation(() => {});
});

describe.each(routes)("$name environment isolation", (route) => {
  it("does not reach production from a preview with only CONVEX_PROD_URL", async () => {
    stubEnvironment({
      VERCEL: "1",
      VERCEL_ENV: "preview",
      CONVEX_PROD_URL: PROD_URL,
      CONVEX_URL: PROD_URL,
      NEXT_PUBLIC_CONVEX_URL: PROD_URL,
    });

    const response = await route.post(route.request());

    expect(response.status).toBe(503);
    expect(convex.clientUrls).toEqual([]);
    expect(convex.mutation).not.toHaveBeenCalled();
  });

  it("does not reach production when the preview URL is the production URL", async () => {
    stubEnvironment({
      VERCEL: "1",
      VERCEL_ENV: "preview",
      CONVEX_PROD_URL: PROD_URL,
      CONVEX_PREVIEW_URL: PROD_URL,
    });

    const response = await route.post(route.request());

    expect(response.status).toBe(503);
    expect(convex.clientUrls).toEqual([]);
  });

  it("writes to the preview deployment from a preview", async () => {
    stubEnvironment({
      VERCEL: "1",
      VERCEL_ENV: "preview",
      CONVEX_PROD_URL: PROD_URL,
      CONVEX_PREVIEW_URL: PREVIEW_URL,
    });

    const response = await route.post(route.request());

    expect(response.status).toBe(200);
    expect(convex.clientUrls).toEqual([PREVIEW_URL]);
    expect(convex.mutation).toHaveBeenCalledTimes(1);
  });

  it("writes to the production deployment from production", async () => {
    stubEnvironment({
      VERCEL: "1",
      VERCEL_ENV: "production",
      CONVEX_PROD_URL: PROD_URL,
      CONVEX_PREVIEW_URL: PREVIEW_URL,
    });

    const response = await route.post(route.request());

    expect(response.status).toBe(200);
    expect(convex.clientUrls).toEqual([PROD_URL]);
  });

  it("does not reach production from an unconfigured local server", async () => {
    stubEnvironment({ CONVEX_PROD_URL: PROD_URL });

    const response = await route.post(route.request());

    expect(response.status).toBe(503);
    expect(convex.clientUrls).toEqual([]);
  });
});
