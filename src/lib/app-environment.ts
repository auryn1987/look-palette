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
 * consent management is approved and released (privacy decision, 2026-12-03).
 * They load only through `ConsentManager`, and only after consent. Even then,
 * the self-assessment stays tracker-free (`src/lib/analytics-routes.ts`).
 * Setting this to false re-enables them in production: it needs explicit
 * approval and its own release verification.
 */
export const analyticsSuspended = true;

/**
 * How the consent banner and the analytics loader behave in this build. The
 * value is fixed when pages are prerendered, at build time.
 *
 * - `live`: production, once analytics are no longer suspended. The banner
 *   is shown and the real vendors load after consent.
 * - `inert`: previews. The banner and preferences work so they can be
 *   reviewed, but no vendor ever loads, so previews never send events to
 *   production properties.
 * - `mock`: browser tests only, never on Vercel. Vendors "load" from the real
 *   hosts with placeholder ids; the tests intercept those requests.
 * - `off`: no banner and no analytics. Production while suspended, and
 *   ordinary local development.
 */
export type ConsentMode = "live" | "inert" | "mock" | "off";

export function getConsentMode(env: Env = process.env, suspended: boolean = analyticsSuspended): ConsentMode {
  switch (getAppEnvironment(env)) {
    case "production":
      return suspended ? "off" : "live";
    case "preview":
      return "inert";
    case "development":
      return env.LOOK_PALETTE_E2E_MOCK_ANALYTICS === "1" && !env.VERCEL ? "mock" : "off";
  }
}

/**
 * Analytics and advertising pixels may only load on the production deployment,
 * so previews and local development never send events to production properties,
 * and only while they are not suspended. Even then they wait for consent.
 */
export function shouldLoadAnalytics(env: Env = process.env, suspended: boolean = analyticsSuspended) {
  return getConsentMode(env, suspended) === "live";
}
