export type AppEnvironment = "production" | "preview" | "development";

type Env = Record<string, string | undefined>;

/**
 * Resolves which environment this server is running in.
 *
 * Vercel sets `VERCEL_ENV` to `production`, `preview` or `development`.
 * Anything on Vercel that does not report a recognised value is treated as
 * `preview` so that it fails closed instead of reaching production services.
 */
export function getAppEnvironment(env: Env = process.env): AppEnvironment {
  switch (env.VERCEL_ENV) {
    case "production":
      return "production";
    case "preview":
      return "preview";
    case "development":
      return "development";
  }

  return env.VERCEL ? "preview" : "development";
}

/**
 * GA4, the Meta Pixel and Microsoft Clarity are suspended site-wide until
 * consent management ships (privacy decision, 2026-12-03). Their configuration
 * stays in `AnalyticsScripts` so they can be restored behind consent. Even then,
 * the self-assessment stays tracker-free (`src/lib/analytics-routes.ts`).
 */
export const analyticsSuspended = true;

/**
 * Analytics and advertising pixels may only load on the production deployment,
 * so previews and local development never send events to production properties,
 * and only while they are not suspended.
 */
export function shouldLoadAnalytics(env: Env = process.env, suspended: boolean = analyticsSuspended) {
  return !suspended && getAppEnvironment(env) === "production";
}
