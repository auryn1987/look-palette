/**
 * Usage limits for a shopping provider (T15.4 steps C and D).
 *
 * Every provider request is reserved first, and a refused reservation means
 * "don't call": the colourway simply shows no offer. Step D replaces the
 * in-memory guard below with persistent counters (shared by every Worker
 * instance) and a kill switch; the provider only depends on `UsageGuard`.
 */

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
