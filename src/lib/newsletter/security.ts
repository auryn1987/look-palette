/*
 * Web Crypto only, so the same code runs in Node (local, CI) and in the
 * Cloudflare Workers runtime.
 */

const encoder = new TextEncoder();

function toHex(buffer: ArrayBuffer) {
  return Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function sha256Hex(value: string) {
  return toHex(await crypto.subtle.digest("SHA-256", encoder.encode(value)));
}

export async function hmacHex(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return toHex(await crypto.subtle.sign("HMAC", key, encoder.encode(value)));
}

/** 32 random bytes, URL-safe base64. */
export function randomToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(32));
  return btoa(String.fromCharCode(...bytes))
    .replaceAll("+", "-")
    .replaceAll("/", "_")
    .replace(/=+$/, "");
}

export function isWellFormedToken(token: unknown): token is string {
  return typeof token === "string" && /^[A-Za-z0-9_-]{43}$/.test(token);
}

/** Constant-time comparison of two strings (length differences included). */
export function timingSafeEqual(a: string, b: string) {
  const left = encoder.encode(a);
  const right = encoder.encode(b);
  let diff = left.length ^ right.length;
  for (let index = 0; index < Math.max(left.length, right.length); index += 1) {
    diff |= (left[index] ?? 0) ^ (right[index] ?? 0);
  }
  return diff === 0;
}

/**
 * Runs `work` and resolves no earlier than `minimumMs` after starting, so the
 * response time doesn't reveal which branch ran (for example whether a
 * confirmation email was requested for an address).
 */
export async function withMinimumDuration<T>(minimumMs: number, work: () => Promise<T>) {
  const started = Date.now();
  try {
    return await work();
  } finally {
    const remaining = minimumMs - (Date.now() - started);
    if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
  }
}

/** Reads a JSON body with a size cap. Returns undefined for anything invalid. */
export async function readJsonBody(request: Request, maxBytes = 4096): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? "0");
  if (declared > maxBytes) return undefined;
  const text = await request.text();
  if (encoder.encode(text).length > maxBytes) return undefined;
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

/**
 * For log lines built from error messages: removes email addresses (also
 * URL-encoded, as in provider contact paths) and anything long enough to be
 * a token or key. Our own messages contain neither; this covers messages
 * from libraries and the runtime.
 */
export function redactForLog(message: string) {
  return message
    .replace(/[^\s/?#="'<>@]+(?:@|%40)[^\s/?#&="'<>]+/gi, "[email]")
    .replace(/[A-Za-z0-9_\-+/=.]{32,}/g, "[redacted]")
    .slice(0, 300);
}
