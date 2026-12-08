import { getAppEnvironment } from "@/lib/app-environment";

type Env = Record<string, string | undefined>;

/**
 * The newsletter is not launched. Until it is, every newsletter page, form and
 * API route is absent from production (pages 404, forms are not rendered,
 * routes return 404). Setting this to true needs explicit approval, an
 * approved provider configuration, the privacy-policy update and its own
 * release verification (docs/NEWSLETTER.md, "Release checklist").
 */
export const newsletterLaunched = false;

/**
 * True when the newsletter UI and API may be served. Previews (Cloudflare
 * staging), local development and CI builds always have it, so it can be
 * reviewed; their backend is the dev Convex deployment and a mock provider
 * that never sends email. Pages are prerendered, so this is decided at build
 * time for them and at request time for API routes; both see the same
 * variables.
 */
export function isNewsletterEnabled(env: Env = process.env, launched: boolean = newsletterLaunched) {
  return getAppEnvironment(env) === "production" ? launched : true;
}
