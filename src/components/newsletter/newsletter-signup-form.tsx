"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useId, useRef, useState } from "react";
import { NEWSLETTER_CONSENT, type NewsletterSeason, type SignupSource } from "../../../convex/newsletterModel";
import { SeasonSelect } from "./season-select";

type Status = "idle" | "saving" | "sent" | "error";
type Field = "email" | "season" | "consent";

const fieldClass =
  "w-full scroll-mt-32 rounded-2xl border border-stone-500 bg-white px-4 py-3 text-stone-950 outline-none transition focus:border-ink focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2 aria-invalid:border-red-700";

/**
 * Newsletter signup: email, season (or "I don't know my season yet") and an
 * unticked consent box. Nothing is subscribed here: the server asks the email
 * provider to send a confirmation link (double opt-in), and the answer is the
 * same whether or not the address is already known.
 *
 * No analytics events are sent from this form.
 */
export function NewsletterSignupForm({
  source,
  defaultSeason,
  submitLabel = "Subscribe",
}: {
  source: SignupSource;
  defaultSeason?: NewsletterSeason;
  submitLabel?: string;
}) {
  const id = useId();
  const [email, setEmail] = useState("");
  const [season, setSeason] = useState<NewsletterSeason | "">(defaultSeason ?? "");
  const [consent, setConsent] = useState(false);
  const [status, setStatus] = useState<Status>("idle");
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({});
  const sentRef = useRef<HTMLDivElement>(null);
  const emailRef = useRef<HTMLInputElement>(null);
  const seasonRef = useRef<HTMLSelectElement>(null);
  const consentRef = useRef<HTMLInputElement>(null);

  const ids = {
    email: `${id}-email`,
    season: `${id}-season`,
    seasonHint: `${id}-season-hint`,
    consent: `${id}-consent`,
    status: `${id}-status`,
    error: (field: Field) => `${id}-${field}-error`,
  };

  function validate() {
    const found: Partial<Record<Field, string>> = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) found.email = "Enter a valid email address.";
    if (!season) found.season = "Choose your season, or “I don’t know my season yet”.";
    if (!consent) found.consent = "Tick the box to confirm you want the newsletter.";
    return found;
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const found = validate();
    setErrors(found);
    const first = (["email", "season", "consent"] as const).find((field) => found[field]);
    if (first) {
      setStatus("idle");
      setMessage("");
      // After the error messages render: focusing first lets scroll anchoring
      // push the field off-screen when they appear.
      const target = { email: emailRef, season: seasonRef, consent: consentRef }[first];
      requestAnimationFrame(() => {
        target.current?.scrollIntoView({ block: "center" });
        target.current?.focus({ preventScroll: true });
      });
      return;
    }

    setStatus("saving");
    setMessage("");
    let response: Response;
    try {
      response = await fetch("/api/newsletter/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email,
          season,
          source,
          consent: true,
          consentTextVersion: NEWSLETTER_CONSENT.version,
        }),
      });
    } catch {
      setStatus("error");
      setMessage("We couldn’t reach Look Palette. Check your connection and try again.");
      return;
    }

    const data = (await response.json().catch(() => ({}))) as { message?: string; error?: string };
    if (!response.ok) {
      setStatus("error");
      setMessage(data.error ?? "The newsletter isn’t available right now. Please try again later.");
      return;
    }

    setStatus("sent");
    setMessage(data.message ?? "Check your inbox to confirm your subscription.");
    requestAnimationFrame(() => sentRef.current?.focus());
  }

  if (status === "sent") {
    return (
      <div
        ref={sentRef}
        tabIndex={-1}
        role="status"
        className="rounded-3xl border border-ink bg-white p-6 outline-none focus-visible:ring-2 focus-visible:ring-ink"
        data-testid="newsletter-sent"
      >
        <p className="text-xl font-semibold text-stone-950">Check your inbox</p>
        <p className="mt-2 leading-7 text-stone-700">{message}</p>
        <p className="mt-2 text-sm leading-6 text-stone-600">
          You won&apos;t receive the newsletter until you click the confirmation link. If it doesn&apos;t
          arrive in a few minutes, check your spam or promotions folder.
        </p>
      </div>
    );
  }

  const describe = (field: Field, ...extra: string[]) =>
    [...extra, errors[field] ? ids.error(field) : null].filter(Boolean).join(" ") || undefined;

  return (
    <form noValidate onSubmit={handleSubmit} aria-busy={status === "saving"} className="space-y-5" data-testid="newsletter-form">
      <div className="space-y-2">
        <label htmlFor={ids.email} className="block text-sm font-semibold text-stone-800">
          Email address
        </label>
        <input
          ref={emailRef}
          id={ids.email}
          type="email"
          name="email"
          autoComplete="email"
          inputMode="email"
          required
          maxLength={254}
          value={email}
          onChange={(event) => setEmail(event.target.value)}
          aria-invalid={errors.email ? true : undefined}
          aria-describedby={describe("email")}
          className={fieldClass}
        />
        {errors.email ? (
          <p id={ids.error("email")} className="text-sm font-medium text-red-700">
            {errors.email}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <label htmlFor={ids.season} className="block text-sm font-semibold text-stone-800">
          Your season
        </label>
        <p id={ids.seasonHint} className="text-sm leading-6 text-stone-600">
          We&apos;ll tailor each issue to this season. You can change it later from any newsletter email.
        </p>
        <SeasonSelect
          ref={seasonRef}
          id={ids.season}
          value={season}
          onChange={setSeason}
          invalid={Boolean(errors.season)}
          describedBy={describe("season", ids.seasonHint)}
          className={fieldClass}
        />
        {errors.season ? (
          <p id={ids.error("season")} className="text-sm font-medium text-red-700">
            {errors.season}
          </p>
        ) : null}
      </div>

      <div className="space-y-2">
        <div className="flex items-start gap-3">
          <input
            ref={consentRef}
            id={ids.consent}
            type="checkbox"
            name="consent"
            required
            checked={consent}
            onChange={(event) => setConsent(event.target.checked)}
            aria-invalid={errors.consent ? true : undefined}
            aria-describedby={describe("consent")}
            className="mt-1 size-5 shrink-0 scroll-mt-32 accent-ink focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
          />
          <label htmlFor={ids.consent} className="leading-7 text-stone-800">
            {NEWSLETTER_CONSENT.text}
          </label>
        </div>
        {errors.consent ? (
          <p id={ids.error("consent")} className="text-sm font-medium text-red-700">
            {errors.consent}
          </p>
        ) : null}
        <p className="text-sm leading-6 text-stone-600">
          We&apos;ll email you a link to confirm first. This is separate from shopping updates. See our{" "}
          <Link href="/privacy-policy" className="font-semibold text-stone-900 underline underline-offset-4">
            Privacy Policy
          </Link>
          .
        </p>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <button
          type="submit"
          disabled={status === "saving"}
          className="button-primary min-h-12 w-full disabled:opacity-70 sm:w-auto"
        >
          {status === "saving" ? "Sending…" : submitLabel}
        </button>
      </div>

      {/* Always present, so the result is announced when it appears. */}
      <p id={ids.status} role="status" className="text-sm font-medium text-red-700">
        {status === "error" ? message : ""}
      </p>
    </form>
  );
}
