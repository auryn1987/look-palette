export type AppEnvironment = "production" | "preview" | "development";

/** Where this code is running or being built for. */
export type HostingPlatform = "vercel" | "cloudflare" | "local";

type Env = Record<string, string | undefined>;

/**
 * True inside the Cloudflare Workers runtime (workerd), including a local
 * `vite preview` of the Worker.
 */
export function isWorkersRuntime() {
  return (
    typeof navigator !== "undefined" &&
    navigator.userAgent === "Cloudflare-Workers"
  );
}

/**
 * Vercel is recognised by its own variables. Cloudflare has no equivalent of
 * `VERCEL_ENV`, so a Cloudflare build or Worker declares `LOOK_PALETTE_ENV`
 * (`production`, `preview` or `local`; see `docs/CLOUDFLARE.md`). Running in
 * workerd without it still counts as Cloudflare, so it fails closed below.
 */
export function getHostingPlatform(
  env: Env = process.env,
  inWorkersRuntime: boolean = isWorkersRuntime(),
): HostingPlatform {
  if (env.VERCEL || env.VERCEL_ENV) {
    return "vercel";
  }
  if (env.LOOK_PALETTE_ENV || inWorkersRuntime) {
    return "cloudflare";
  }
  return "local";
}

/**
 * Resolves which environment this server is running in.
 *
 * - Vercel sets `VERCEL_ENV` to `production`, `preview` or `development`.
 *   Anything on Vercel that does not report a recognised value is treated as
 *   `preview` so that it fails closed instead of reaching production services.
 * - On Cloudflare only `LOOK_PALETTE_ENV=production` is production. `preview`,
 *   and `local` off the Workers runtime, map as named; a missing, unknown or
 *   malformed value is `preview`, as is `local` inside a deployed Worker.
 *   Variables from both platforms at once are treated as `preview`.
 * - Anything else is local development.
 */
export function getAppEnvironment(
  env: Env = process.env,
  inWorkersRuntime: boolean = isWorkersRuntime(),
): AppEnvironment {
  const platform = getHostingPlatform(env, inWorkersRuntime);

  if (platform === "vercel") {
    if (env.LOOK_PALETTE_ENV) {
      return "preview";
    }
    switch (env.VERCEL_ENV) {
      case "production":
        return "production";
      case "preview":
        return "preview";
      case "development":
        return "development";
    }
    return "preview";
  }

  if (platform === "cloudflare") {
    switch (env.LOOK_PALETTE_ENV) {
      case "production":
        return "production";
      case "local":
        return inWorkersRuntime ? "preview" : "development";
    }
    return "preview";
  }

  return "development";
}

/**
 * The off switch for analytics and the consent banner in production. They were
 * suspended from 2026-12-03 until the consent manager was released. Cloudflare
 * Web Analytics is the only vendor. It loads only through `ConsentManager`, and only after consent. Even
 * then, the self-assessment stays tracker-free (`src/lib/analytics-routes.ts`).
 * The Privacy Policy (section 3.4) describes analytics as running with
 * permission, so change it with this value.
 */
export const analyticsSuspended = false;

/**
 * How the consent banner and the analytics loader behave in this build. The
 * value is fixed when pages are prerendered, at build time.
 *
 * - `live`: production, once analytics are no longer suspended. The banner
 *   is shown and Cloudflare Web Analytics loads after consent, but only on
 *   lookpalette.com (`beaconToken` in `src/components/consent/vendors.ts`).
 * - `inert`: previews, including Cloudflare staging. The banner and preferences work so they can be
 *   reviewed, but no analytics ever load, so previews never count as visits.
 * - `mock`: browser tests only, never on Vercel or Cloudflare. The beacon "loads" from the
 *   real host with a placeholder token; the tests intercept those requests.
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
      return env.LOOK_PALETTE_E2E_MOCK_ANALYTICS === "1" && getHostingPlatform(env) === "local"
        ? "mock"
        : "off";
  }
}

/**
 * Analytics may only load on the production deployment, so previews and local
 * development never count as visits, and only while they are not suspended. Even then they wait for consent.
 */
export function shouldLoadAnalytics(env: Env = process.env, suspended: boolean = analyticsSuspended) {
  return getConsentMode(env, suspended) === "live";
}
