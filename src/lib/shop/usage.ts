/**
 * Usage limits for a shopping provider (T15.4 steps C and D).
 *
 * Every provider request is reserved first, and a refused reservation means
 * "don't call": the colourway simply shows no offer. The Convex guard
 * (persistent counters shared by every Worker instance, a server-side kill
 * switch, `convex/providerUsage.ts`) is the one for real traffic; the
 * in-memory guard is for tests and synthetic local runs.
 */

import type { FunctionArgs, FunctionReference, FunctionReturnType } from "convex/server";
import { api } from "../../../convex/_generated/api";

export interface UsageGuard {
  /** Reserves one request. `discovery` (paid search) needs remaining free credits. False: don't call. */
  reserve(kind: "detail" | "discovery", remainingFreeCredits?: number): Promise<boolean>;
  /** The provider asked us to slow down (HTTP 429 with Retry-After). */
  pause(seconds: number): Promise<void>;
}

/** Pilot limits, inside Channel3's free allowance and documented rate limits. */
export const pilotLimits = {
  monthlyDiscovery: 200,
  dailyRequests: 8_000,
  perSecond: 5,
};

/** Per-instance counters, for tests and local synthetic runs only: they reset with the process. */
export function createMemoryUsageGuard(overrides: Partial<typeof pilotLimits> = {}): UsageGuard & { limits: typeof pilotLimits } {
  const limits = { ...pilotLimits, ...overrides };
  if (Object.values(limits).some((value) => !Number.isSafeInteger(value) || value < 1)) {
    throw new Error("Invalid usage limits");
  }
  let month = "";
  let day = "";
  let credits = 0;
  let requests = 0;
  let recent: number[] = [];
  let pausedUntil = 0;

  return {
    limits,
    async pause(seconds) {
      pausedUntil = Math.max(pausedUntil, Date.now() + seconds * 1000);
    },
    async reserve(kind, remainingFreeCredits = 0) {
      const now = Date.now();
      const today = new Date(now).toISOString().slice(0, 10);
      if (day !== today) {
        requests = 0;
        day = today;
      }
      if (month !== today.slice(0, 7)) {
        credits = 0;
        month = today.slice(0, 7);
      }
      recent = recent.filter((time) => now - time < 1000);
      if (now < pausedUntil || requests >= limits.dailyRequests || recent.length >= limits.perSecond) return false;
      if (kind === "discovery") {
        if (!Number.isSafeInteger(remainingFreeCredits) || remainingFreeCredits < 1 || credits >= limits.monthlyDiscovery) return false;
        credits++;
      }
      recent.push(now);
      requests++;
      return true;
    },
  };
}

/** Runs a Convex mutation with the server secret added. */
export type ConvexUsageTransport = <M extends FunctionReference<"mutation">>(
  ref: M,
  args: Omit<FunctionArgs<M>, "serverSecret">,
) => Promise<FunctionReturnType<M>>;

/**
 * Persistent limits in Convex. Fails closed: any error refuses the request.
 * Website traffic only ever reserves free product-detail requests; paid
 * search (`discovery`) is an operator action at curation time, never
 * triggered by a page view, so this guard refuses it without asking Convex.
 */
export function createConvexUsageGuard(mutation: ConvexUsageTransport, provider: "channel3" = "channel3"): UsageGuard {
  return {
    async reserve(kind) {
      if (kind !== "detail") return false;
      try {
        const result = await mutation(api.providerUsage.reserve, { provider, kind });
        return result.ok === true;
      } catch {
        return false;
      }
    },
    async pause(seconds) {
      try {
        await mutation(api.providerUsage.pause, { provider, seconds });
      } catch {
        // The request already failed; nothing more to do.
      }
    },
  };
}
