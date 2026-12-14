import { NextRequest } from "next/server";
import { ConvexError } from "convex/values";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FORM_RATE_LIMITS,
  WAITLIST_ACCEPTED,
  normalizeUtm,
  parseContact,
  parseWaitlist,
  waitlistSource,
} from "../convex/formModel";

/*
 * T14.6 PR A: the public waitlist and contact routes. Convex is mocked; the
 * Convex-side checks arrive with PR B.
 */

const convex = vi.hoisted(() => ({ mutation: vi.fn() }));

vi.mock("convex/browser", () => ({
  ConvexHttpClient: class {
    mutation = convex.mutation;
  },
}));

import { POST as contactPost } from "@/app/api/contact/route";
import { POST as subscribePost } from "@/app/api/subscribe/route";

const PREVIEW_URL = "https://preview-example-456.convex.cloud";
let client = 0;

function post(
  path: string,
  body: unknown,
  { ip = `198.51.100.${++client % 250}`, headers = {} as Record<string, string>, raw }: {
    ip?: string | null;
    headers?: Record<string, string>;
    raw?: string;
  } = {},
) {
  return new NextRequest(`https://lookpalette.test${path}`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      ...(ip ? { "x-forwarded-for": ip } : {}),
      ...headers,
    },
    body: raw ?? JSON.stringify(body),
  });
}

// A made-up token-like value (not any provider's key format).
const FAKE_TOKEN = `fake-token-${"x".repeat(40)}`;

const signup = { email: "Someone@Example.com ", source: "home" };
const message = { firstName: "Ada", lastName: "Lovelace", email: "ada@example.com", message: "Hello, a question about palettes." };

let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  vi.stubEnv("VERCEL", "1");
  vi.stubEnv("VERCEL_ENV", "preview");
  vi.stubEnv("CONVEX_PREVIEW_URL", PREVIEW_URL);
  vi.stubEnv("CONVEX_PROD_URL", "https://prod-example-123.convex.cloud");
  convex.mutation.mockReset();
  convex.mutation.mockResolvedValue({ alreadySubscribed: false });
  vi.spyOn(console, "warn").mockImplementation(() => {});
  errors = vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

async function snapshot(response: Response) {
  return { status: response.status, body: await response.text(), cacheControl: response.headers.get("cache-control") };
}

describe("waitlist enumeration resistance", () => {
  it("answers a new and an already-listed address identically", async () => {
    convex.mutation.mockResolvedValueOnce({ alreadySubscribed: false });
    const fresh = await snapshot(await subscribePost(post("/api/subscribe", signup)));
    convex.mutation.mockResolvedValueOnce({ alreadySubscribed: true });
    const repeat = await snapshot(await subscribePost(post("/api/subscribe", signup)));

    expect(fresh).toEqual(repeat);
    expect(fresh.status).toBe(200);
    expect(JSON.parse(fresh.body)).toEqual({ message: WAITLIST_ACCEPTED });
    expect(fresh.body).not.toMatch(/already/i);
  });

  it("pads both paths to the same minimum time", async () => {
    // A fast and a slower Convex answer, as a new insert might be.
    convex.mutation.mockImplementationOnce(async () => ({ alreadySubscribed: true }));
    convex.mutation.mockImplementationOnce(
      () => new Promise((resolve) => setTimeout(() => resolve({ alreadySubscribed: false }), 150)),
    );
    const durations: number[] = [];
    for (let run = 0; run < 2; run += 1) {
      const started = performance.now();
      await subscribePost(post("/api/subscribe", signup));
      durations.push(performance.now() - started);
    }
    for (const duration of durations) expect(duration).toBeGreaterThanOrEqual(590);
    // Both finish at the floor: the 150 ms difference is hidden. (Network
    // latency beyond the floor is not; see docs/BACKEND-SECURITY.md.)
    expect(Math.abs(durations[0] - durations[1])).toBeLessThan(100);
  });

  it("handles concurrent submissions of the same address the same way", async () => {
    convex.mutation
      .mockResolvedValueOnce({ alreadySubscribed: false })
      .mockResolvedValueOnce({ alreadySubscribed: true })
      .mockResolvedValueOnce({ alreadySubscribed: true });
    const results = await Promise.all(
      [1, 2, 3].map((n) => subscribePost(post("/api/subscribe", signup, { ip: `203.0.113.${n}` })).then(snapshot)),
    );
    expect(new Set(results.map((result) => JSON.stringify(result))).size).toBe(1);
    expect(convex.mutation).toHaveBeenCalledTimes(3);
  });

  it("sends Convex the normalised address and an allow-listed source", async () => {
    await subscribePost(post("/api/subscribe", { ...signup, source: "<script>", utmSource: "newsletter", utmMedium: "x".repeat(101) }));
    expect(convex.mutation).toHaveBeenCalledWith(
      expect.anything(),
      { email: "someone@example.com", source: "other", utmSource: "newsletter" },
      expect.anything(),
    );
  });
});

describe("request validation", () => {
  const routes = [
    { name: "/api/subscribe", handler: subscribePost, body: signup },
    { name: "/api/contact", handler: contactPost, body: message },
  ] as const;

  describe.each(routes)("$name", ({ name, handler, body }) => {
    it("rejects non-JSON and cross-site requests before reading them", async () => {
      for (const request of [
        post(name, body, { headers: { "content-type": "text/plain" } }),
        post(name, body, { headers: { origin: "https://attacker.example" } }),
      ]) {
        const response = await handler(request);
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: "Invalid request." });
      }
      expect(convex.mutation).not.toHaveBeenCalled();
    });

    it("accepts a same-origin browser request", async () => {
      const response = await handler(post(name, body, { headers: { origin: "https://lookpalette.test" } }));
      expect(response.status).toBe(200);
    });

    it("rejects malformed, oversized and unexpected bodies without calling Convex", async () => {
      const cases = [
        post(name, null, { raw: "{not json" }),
        post(name, null, { raw: "[]" }),
        post(name, { ...body, extra: "field" }),
        post(name, { ...body, email: ["a@b.co"] }),
        post(name, { ...body, padding: "x".repeat(9000) }),
      ];
      for (const request of cases) {
        const response = await handler(request);
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: "Invalid request." });
      }
      expect(convex.mutation).not.toHaveBeenCalled();
    });

    it("rejects an invalid email with a field message", async () => {
      for (const email of ["not-an-email", "a@b", `${"a".repeat(250)}@example.com`, "a\u0000@example.com"]) {
        const response = await handler(post(name, { ...body, email }));
        expect(response.status).toBe(400);
        expect(await response.json()).toEqual({ error: "Enter a valid email address." });
      }
    });

    it("never returns Convex's own error text", async () => {
      convex.mutation.mockRejectedValueOnce(new ConvexError("Internal detail from Convex for someone@example.com"));
      const response = await handler(post(name, body));
      expect(response.status).toBe(400);
      expect(await response.text()).not.toMatch(/Internal detail|@example\.com/);
    });

    it("answers unexpected failures generically and logs them redacted", async () => {
      convex.mutation.mockRejectedValueOnce(
        new Error(`fetch failed for ada@example.com at ${PREVIEW_URL}/api/mutation`, {
          cause: new Error(`token=${FAKE_TOKEN}`),
        }),
      );
      const response = await handler(post(name, body));
      expect(response.status).toBe(500);
      const text = await response.text();
      expect(text).not.toMatch(/fetch failed|example\.com|convex|fake-token/i);
      expect(JSON.parse(text).error).toMatch(/right now\. Please try again later\.$/);

      const logged = JSON.stringify(errors.mock.calls);
      expect(logged).not.toContain("ada@example.com");
      expect(logged).not.toContain(FAKE_TOKEN);
      expect(logged).not.toContain("/api/mutation");
      // Still useful: what failed and where.
      expect(logged).toContain("failed:");
      expect(logged).toContain("preview-example-456.convex.cloud");
      expect(logged).toContain("[email]");
    });
  });
});

describe("in-memory rate limits", () => {
  it("limits the waitlist per client and leaves other clients alone", async () => {
    const { max } = FORM_RATE_LIMITS.waitlistPerClient;
    vi.useFakeTimers({ toFake: ["Date"] });
    const ip = "192.0.2.10";
    for (let n = 0; n < max; n += 1) {
      expect((await subscribePost(post("/api/subscribe", signup, { ip }))).status).toBe(200);
    }
    const limited = await subscribePost(post("/api/subscribe", signup, { ip }));
    expect(limited.status).toBe(429);
    expect(await limited.json()).toEqual({ error: "Too many requests. Please try again later." });
    expect((await subscribePost(post("/api/subscribe", signup, { ip: "192.0.2.11" }))).status).toBe(200);
  }, 15_000);

  it("limits contact messages and recovers after the window", async () => {
    const { max, windowMs } = FORM_RATE_LIMITS.contactPerClient;
    vi.useFakeTimers({ toFake: ["Date"] });
    const ip = "192.0.2.20";
    for (let n = 0; n < max; n += 1) {
      expect((await contactPost(post("/api/contact", message, { ip }))).status).toBe(200);
    }
    expect((await contactPost(post("/api/contact", message, { ip }))).status).toBe(429);
    vi.setSystemTime(Date.now() + windowMs + 1);
    expect((await contactPost(post("/api/contact", message, { ip }))).status).toBe(200);
  });

  it("puts requests without a client address in one shared bucket", async () => {
    const { max } = FORM_RATE_LIMITS.contactPerClient;
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 365 * 24 * 60 * 60 * 1000);
    for (let n = 0; n < max; n += 1) {
      expect((await contactPost(post("/api/contact", message, { ip: null }))).status).toBe(200);
    }
    expect((await contactPost(post("/api/contact", message, { ip: null }))).status).toBe(429);
  });

  it("counts invalid requests too", async () => {
    const { max } = FORM_RATE_LIMITS.contactPerClient;
    vi.useFakeTimers({ toFake: ["Date"] });
    const ip = "192.0.2.30";
    for (let n = 0; n < max; n += 1) {
      expect((await contactPost(post("/api/contact", { ...message, email: "bad" }, { ip }))).status).toBe(400);
    }
    expect((await contactPost(post("/api/contact", message, { ip }))).status).toBe(429);
    expect(convex.mutation).not.toHaveBeenCalled();
  });
});

describe("form model", () => {
  it("keeps the known waitlist sources and maps anything else to other", () => {
    for (const source of ["home", "footer", "seasonal-analysis-footer"]) expect(waitlistSource(source)).toBe(source);
    for (const source of [undefined, "", "unknown", "HOME", "e2e", 42, "x".repeat(200)]) {
      expect(waitlistSource(source)).toBe("other");
    }
  });

  it("drops implausible campaign tags instead of rejecting the signup", () => {
    expect(normalizeUtm("  spring_2027 ")).toBe("spring_2027");
    expect(normalizeUtm("Instagram Stories")).toBe("Instagram Stories");
    for (const tag of ["", "   ", "x".repeat(101), "<b>", 'a"b', "line\nbreak", 7]) expect(normalizeUtm(tag)).toBeUndefined();
    const parsed = parseWaitlist({ email: "a@b.co", utmCampaign: "<script>" });
    expect(parsed).toEqual({ ok: true, value: { email: "a@b.co", source: "other" } });
  });

  it("validates contact fields with the existing messages", () => {
    expect(parseContact({ ...message, firstName: " " })).toEqual({ ok: false, error: "All fields are required." });
    expect(parseContact({ ...message, lastName: "x".repeat(51) })).toEqual({
      ok: false,
      error: "Last name must be 50 characters or less.",
    });
    expect(parseContact({ ...message, message: "short" })).toEqual({
      ok: false,
      error: "Message must be between 10 and 1000 characters.",
    });
    expect(parseContact({ ...message, firstName: "Ada\nLovelace" })).toEqual({ ok: false, error: "Invalid request." });
    expect(parseContact({ ...message, message: "Line one\nLine two\ttabbed" })).toMatchObject({ ok: true });
    expect(parseContact({ ...message, message: "x".repeat(1000) })).toMatchObject({ ok: true });
  });
});
