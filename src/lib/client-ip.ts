import { getHostingPlatform } from "@/lib/app-environment";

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
