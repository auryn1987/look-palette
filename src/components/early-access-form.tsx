"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useId, useState } from "react";

const UTM_STORAGE_KEY = "look-palette-utms";

type UtmParameters = {
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  utmContent?: string;
};

const utmQueryKeys = {
  utm_source: "utmSource",
  utm_medium: "utmMedium",
  utm_campaign: "utmCampaign",
  utm_content: "utmContent",
} as const;

const utmProperties = Object.values(utmQueryKeys);

function getUtmParameters(): UtmParameters {
  const query = new URLSearchParams(window.location.search);
  const fromUrl: UtmParameters = {};

  for (const [queryKey, property] of Object.entries(utmQueryKeys)) {
    const value = query.get(queryKey)?.trim();
    if (value) {
      fromUrl[property] = value;
    }
  }

  try {
    if (Object.keys(fromUrl).length > 0) {
      window.sessionStorage.setItem(UTM_STORAGE_KEY, JSON.stringify(fromUrl));
      return fromUrl;
    }

    const stored = window.sessionStorage.getItem(UTM_STORAGE_KEY);
    if (!stored) {
      return {};
    }

    const parsed = JSON.parse(stored) as Partial<
      Record<(typeof utmProperties)[number], unknown>
    >;
    const fromStorage: UtmParameters = {};

    for (const property of utmProperties) {
      const value = parsed[property];
      if (typeof value === "string" && value.trim()) {
        fromStorage[property] = value.trim();
      }
    }

    return fromStorage;
  } catch {
    return fromUrl;
  }
}

declare global {
  interface Window {
    fbq?: (...args: unknown[]) => void;
    gtag?: (...args: unknown[]) => void;
  }
}

export function EarlyAccessForm({
  buttonLabel = "Notify me",
  placeholder = "Enter your email",
  theme = "dark",
  source = "site",
}: {
  buttonLabel?: string;
  placeholder?: string;
  theme?: "dark" | "light";
  source?: string;
}) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "saving" | "success" | "error">(
    "idle",
  );
  const [message, setMessage] = useState("");
  const id = useId();

  useEffect(() => {
    getUtmParameters();
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("saving");
    setMessage("");

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, source, ...getUtmParameters() }),
      });
      const data = (await response.json()) as {
        alreadySubscribed?: boolean;
        message?: string;
        error?: string;
      };

      if (!response.ok) {
        throw new Error(data.error ?? "Unable to join the list right now.");
      }

      setStatus("success");
      setMessage(data.message ?? "You are on the early access list.");
      setEmail("");

      if (!data.alreadySubscribed && typeof window.gtag === "function") {
        window.gtag("event", "early_access_signup");
      }

      if (!data.alreadySubscribed && typeof window.fbq === "function") {
        window.fbq("track", "Lead");
      }
    } catch (error) {
      setStatus("error");
      setMessage(
        error instanceof Error && error.message
          ? error.message
          : "Unable to join the list right now.",
      );
    }
  }

  const isDark = theme === "dark";
  const inputId = `${id}-email`;
  const messageId = `${id}-message`;
  const noticeId = `${id}-notice`;

  return (
    <form className="space-y-3" onSubmit={handleSubmit} aria-busy={status === "saving"}>
      <label htmlFor={inputId} className={isDark ? "block text-sm font-semibold text-white/85" : "block text-sm font-semibold text-stone-800"}>
        Email address
      </label>
      <div className="flex flex-col gap-3 sm:flex-row">
        <input
          id={inputId}
          type="email"
          name="email"
          autoComplete="email"
          required
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          placeholder={placeholder}
          // The result first, so an error is announced before the notice.
          aria-describedby={message ? `${messageId} ${noticeId}` : noticeId}
          aria-invalid={status === "error" ? true : undefined}
          className={
            isDark
              ? "w-full rounded-full border border-white/40 bg-white/6 px-5 py-3 text-white placeholder:text-white/60 outline-none transition focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-ink"
              : "w-full rounded-full border border-stone-500 bg-white px-5 py-3 text-stone-900 placeholder:text-stone-500 outline-none transition focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
          }
        />
        <button
          type="submit"
          disabled={status === "saving"}
          className={
            isDark
              ? "rounded-full sm:whitespace-nowrap bg-white px-5 py-3 font-semibold text-ink transition hover:bg-white/90 disabled:opacity-70"
              : "rounded-full sm:whitespace-nowrap bg-black px-5 py-3 font-semibold text-white transition hover:opacity-90 disabled:opacity-70"
          }
        >
          {status === "saving" ? "Submitting..." : buttonLabel}
        </button>
      </div>
      {/* Collection notice (T14.5): what the address is for, before it is sent. */}
      <p id={noticeId} className={isDark ? "text-sm leading-6 text-white/72" : "text-sm leading-6 text-stone-600"}>
        We&apos;ll use your email only to tell you once when shopping launches.{" "}
        {/* Inherits the notice's colour (a global rule sets links to inherit). */}
        <Link href="/privacy-policy" className="font-semibold underline underline-offset-4">
          Privacy Policy
        </Link>
      </p>
      {/* Always present, so the result is announced when it appears. */}
      <p
        id={messageId}
        role="status"
        className={
            status === "error"
              ? isDark
                ? "text-sm text-red-300"
                : "text-sm text-red-600"
              : isDark
                ? "text-sm text-emerald-300"
                : "text-sm text-emerald-700"
        }
      >
        {message}
      </p>
    </form>
  );
}
