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
 * Analytics and advertising pixels only load on the production deployment so
 * previews and local development never send events to production properties.
 */
export function shouldLoadAnalytics(env: Env = process.env) {
  return getAppEnvironment(env) === "production";
}
