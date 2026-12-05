import { describe, expect, it } from "vitest";
import { getClientIp } from "@/lib/client-ip";

const headers = (init: Record<string, string>) => new Headers(init);

describe("getClientIp", () => {
  it("uses Vercel's x-forwarded-for on Vercel and ignores cf-connecting-ip", () => {
    const vercel = { VERCEL: "1", VERCEL_ENV: "production" };
    expect(getClientIp(headers({ "x-forwarded-for": "203.0.113.5, 10.0.0.1" }), vercel, false)).toBe("203.0.113.5");
    expect(getClientIp(headers({ "cf-connecting-ip": "198.51.100.9" }), vercel, false)).toBe("unknown");
  });

  it("uses Cloudflare's cf-connecting-ip on Cloudflare and ignores x-forwarded-for", () => {
    const cloudflare = { LOOK_PALETTE_ENV: "production" };
    expect(
      getClientIp(headers({ "cf-connecting-ip": "198.51.100.9", "x-forwarded-for": "203.0.113.5" }), cloudflare, true),
    ).toBe("198.51.100.9");
    expect(getClientIp(headers({ "x-forwarded-for": "203.0.113.5" }), cloudflare, true)).toBe("unknown");
    expect(getClientIp(headers({ "cf-connecting-ip": "198.51.100.9" }), {}, true)).toBe("198.51.100.9");
  });

  it("falls back to one shared key when the header is missing", () => {
    expect(getClientIp(headers({}), {}, false)).toBe("unknown");
    expect(getClientIp(headers({ "x-forwarded-for": " " }), {}, false)).toBe("unknown");
  });
});
