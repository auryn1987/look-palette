import { ConvexHttpClient } from "convex/browser";
import type { FunctionReference, FunctionReturnType } from "convex/server";
import { ConvexError } from "convex/values";
import { type AppEnvironment, getAppEnvironment, getHostingPlatform } from "@/lib/app-environment";

type Env = Record<string, string | undefined>;

export interface ConvexTarget {
  environment: AppEnvironment;
  url: string | null;
  /** Why no URL was resolved. Never contains the URL itself. */
  reason?: string;
}

function normalizeConvexUrl(url: string | undefined) {
  const normalized = url?.trim().replace(/\/+$/, "");
  return normalized || null;
}

/**
 * Picks the Convex deployment for the current environment.
 *
 * - production: `CONVEX_PROD_URL` only.
 * - preview: `CONVEX_PREVIEW_URL` only. `CONVEX_PROD_URL` is never read as a
 *   fallback, so a preview with missing configuration has no backend at all.
 * - development: `CONVEX_URL`, then `NEXT_PUBLIC_CONVEX_URL`.
 *
 * Outside production, a URL that matches `CONVEX_PROD_URL` is refused.
 */
export function resolveConvexTarget(env: Env = process.env): ConvexTarget {
  const environment = getAppEnvironment(env);
  const productionUrl = normalizeConvexUrl(env.CONVEX_PROD_URL);

  if (environment === "production") {
    return productionUrl
      ? { environment, url: productionUrl }
      : { environment, url: null, reason: "CONVEX_PROD_URL is not set." };
  }

  const url =
    environment === "preview"
      ? normalizeConvexUrl(env.CONVEX_PREVIEW_URL)
      : normalizeConvexUrl(env.CONVEX_URL ?? env.NEXT_PUBLIC_CONVEX_URL);

  if (!url) {
    return {
      environment,
      url: null,
      reason:
        environment === "preview"
          ? "CONVEX_PREVIEW_URL is not set."
          : "CONVEX_URL or NEXT_PUBLIC_CONVEX_URL is not set.",
    };
  }

  if (productionUrl && url === productionUrl) {
    return {
      environment,
      url: null,
      reason: `Refusing to use the production Convex deployment in ${environment}.`,
    };
  }

  return { environment, url };
}

export function getConvexUrl(env: Env = process.env) {
  return resolveConvexTarget(env).url;
}

export function isConvexConfigured(env: Env = process.env) {
  const target = resolveConvexTarget(env);

  if (!target.url) {
    console.warn("Convex is not configured:", {
      environment: target.environment,
      reason: target.reason,
    });
  }

  return Boolean(target.url);
}

export function getConvexErrorMessage(error: unknown, fallback: string) {
  if (error instanceof ConvexError) {
    return typeof error.data === "string" ? error.data : fallback;
  }

  if (error instanceof Error) {
    const cause =
      error.cause instanceof Error && error.cause.message
        ? error.cause.message
        : undefined;
    const message = [error.message, cause].filter(Boolean).join(": ");
    if (message) {
      return message;
    }
  }

  return fallback;
}

export function logConvexError(label: string, error: unknown) {
  const url = getConvexUrl();
  let host = "unset";

  try {
    host = url ? new URL(url).host : "unset";
  } catch {
    host = "invalid";
  }

  console.error(label, {
    name: error instanceof Error ? error.name : typeof error,
    message: error instanceof Error ? error.message : String(error),
    cause:
      error instanceof Error && error.cause instanceof Error
        ? error.cause.message
        : undefined,
    convexHost: host,
    environment: getAppEnvironment(),
  });
}

function assertUsableConvexUrl(url: string) {
  if (
    getHostingPlatform() !== "local" &&
    (url.includes("127.0.0.1") || url.includes("localhost"))
  ) {
    throw new Error(
      "Convex is pointed at a local deployment. Set the deployed Convex URL for this environment.",
    );
  }
}

export async function runMutation<Mutation extends FunctionReference<"mutation">>(
  mutation: Mutation,
  args: Mutation["_args"],
): Promise<FunctionReturnType<Mutation>> {
  const { url, reason } = resolveConvexTarget();

  if (!url) {
    throw new Error(`Convex is not configured. ${reason ?? ""}`.trim());
  }

  assertUsableConvexUrl(url);

  const client = new ConvexHttpClient(url);
  return client.mutation(mutation, args, { skipQueue: true });
}

export async function runQuery<Query extends FunctionReference<"query">>(
  query: Query,
  args: Query["_args"],
): Promise<FunctionReturnType<Query>> {
  const { url, reason } = resolveConvexTarget();

  if (!url) {
    throw new Error(`Convex is not configured. ${reason ?? ""}`.trim());
  }

  assertUsableConvexUrl(url);

  const client = new ConvexHttpClient(url);
  return client.query(query, args);
}

/**
 * The secret that newsletter Convex functions require (docs/BACKEND-SECURITY.md).
 * Each Convex deployment has its own value, and each environment holds only
 * its own, so a misconfigured preview cannot write to production.
 */
export function getConvexServerSecret(env: Env = process.env) {
  const secret = env.CONVEX_SERVER_SECRET?.trim();
  return secret && secret.length >= 32 ? secret : null;
}
