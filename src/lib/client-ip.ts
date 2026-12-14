import { getHostingPlatform } from "@/lib/app-environment";
import { hmacHex } from "@/lib/newsletter/security";

type Env = Record<string, string | undefined>;

/**
 * The visitor's IP address, for rate limiting. Each platform sets its own
 * header and overwrites what the client sent: Cloudflare `cf-connecting-ip`,
 * Vercel `x-forwarded-for`. Only that platform's header is read, so a client
 * cannot choose its own rate-limit key by sending the other one.
 */
export function getClientIp(
  headers: Headers,
  env: Env = process.env,
  inWorkersRuntime?: boolean,
) {
  const header =
    getHostingPlatform(env, inWorkersRuntime) === "cloudflare"
      ? headers.get("cf-connecting-ip")
      : headers.get("x-forwarded-for")?.split(",")[0];
  return header?.trim() || "unknown";
}

/**
 * The rate-limit key for a client: an HMAC of its IP, never the IP itself.
 * Keyed with `RATE_LIMIT_KEY_SECRET`, a Worker-only secret separate from
 * `CONVEX_SERVER_SECRET`, so the Convex deployment (which stores the keys)
 * never holds the key that made them. The key is pseudonymous, not anonymous:
 * whoever holds the secret can test a guessed IP. Requests without an IP all
 * share the key for "unknown". IPv6 addresses are keyed by their /64 prefix,
 * since one connection usually controls a whole /64 and could otherwise
 * rotate past any per-address limit.
 */
export function clientKey(secret: string, clientIp: string) {
  return hmacHex(secret, `client:${rateLimitSubject(clientIp)}`);
}

export function rateLimitSubject(ip: string) {
  const address = ip.trim().toLowerCase();
  if (!address.includes(":")) return address;
  const [head, tail = ""] = address.split("::");
  const left = head ? head.split(":") : [];
  const right = tail ? tail.split(":") : [];
  const groups = address.includes("::")
    ? [...left, ...Array(Math.max(8 - left.length - right.length, 0)).fill("0"), ...right]
    : left;
  return `${groups
    .slice(0, 4)
    .map((group) => group.replace(/^0+(?=.)/, "") || "0")
    .join(":")}::/64`;
}
