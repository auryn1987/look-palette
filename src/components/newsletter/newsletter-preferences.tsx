"use client";

import Link from "next/link";
import type { FormEvent } from "react";
import { useEffect, useId, useRef, useState } from "react";
import type { NewsletterSeason } from "../../../convex/newsletterModel";
import { SeasonSelect } from "./season-select";

type Loaded = { maskedEmail?: string; season?: NewsletterSeason; status?: string };
type View =
  | { state: "loading" }
  | { state: "invalid"; message: string }
  | { state: "ready"; data: Loaded }
  | { state: "unsubscribed" };

const UNAVAILABLE = "Preferences aren’t available right now. Please try again later.";

/** Reads `#t=<token>` (newsletter links) once, then removes it from the address bar. */
function takeToken() {
  const match = /(?:^#|&)t=([A-Za-z0-9_-]{43})(?:&|$)/.exec(window.location.hash);
  if (window.location.hash) {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
  }
  return match?.[1] ?? null;
}

async function callPreferences(body: Record<string, unknown>) {
  const response = await fetch("/api/newsletter/preferences", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as Loaded & { error?: string };
  return { ok: response.ok, status: response.status, data };
}

async function loadView(token: string | null): Promise<View> {
  if (!token) {
    return { state: "invalid", message: "Open this page from the \u201cManage preferences\u201d link in a newsletter email." };
  }
  try {
    const { ok, data } = await callPreferences({ token, action: "view" });
    return ok ? { state: "ready", data } : { state: "invalid", message: data.error ?? UNAVAILABLE };
  } catch {
    return { state: "invalid", message: UNAVAILABLE };
  }
}

export function NewsletterPreferences() {
  const id = useId();
  const tokenRef = useRef<string | null>(null);
  const [view, setView] = useState<View>({ state: "loading" });
  const [season, setSeason] = useState<NewsletterSeason | "">("");
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [confirmingUnsubscribe, setConfirmingUnsubscribe] = useState(false);

  useEffect(() => {
    const token = takeToken();
    tokenRef.current = token;
    let active = true;
    loadView(token).then((next) => {
      if (!active) return;
      setView(next);
      if (next.state === "ready") setSeason(next.data.season ?? "");
    });
    return () => {
      active = false;
    };
  }, []);

  async function saveSeason(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!season || !tokenRef.current) return;
    setSaving(true);
    setNotice("");
    try {
      const { ok, data } = await callPreferences({ token: tokenRef.current, action: "update-season", season });
      setNotice(ok ? "Saved. Future issues will use this season." : (data.error ?? UNAVAILABLE));
    } catch {
      setNotice(UNAVAILABLE);
    } finally {
      setSaving(false);
    }
  }

  async function unsubscribe() {
    if (!tokenRef.current) return;
    setSaving(true);
    setNotice("");
    try {
      const { ok, data } = await callPreferences({ token: tokenRef.current, action: "unsubscribe" });
      if (ok) setView({ state: "unsubscribed" });
      else setNotice(data.error ?? UNAVAILABLE);
    } catch {
      setNotice(UNAVAILABLE);
    } finally {
      setSaving(false);
    }
  }

  if (view.state === "loading") {
    return <p role="status" className="leading-7 text-stone-700">Loading your preferences&hellip;</p>;
  }

  if (view.state === "invalid") {
    return (
      <div role="status" className="space-y-4">
        <p className="leading-7 text-stone-700">{view.message}</p>
        <Link href="/newsletter" className="button-outline">
          Go to the newsletter page
        </Link>
      </div>
    );
  }

  if (view.state === "unsubscribed") {
    return (
      <div role="status" className="space-y-3">
        <p className="text-xl font-semibold text-stone-950">You&apos;re unsubscribed</p>
        <p className="leading-7 text-stone-700">
          You won&apos;t receive the newsletter any more. If you change your mind, you can sign up again
          from the newsletter page and confirm by email.
        </p>
      </div>
    );
  }

  const { maskedEmail, status } = view.data;
  const optedOut = status === "unsubscribed" || status === "suppressed";

  return (
    <div className="space-y-8">
      <p className="leading-7 text-stone-700">
        Preferences for <span className="font-semibold text-stone-950">{maskedEmail}</span>.
        {status === "pending" ? " This subscription isn’t confirmed yet: use the link in your confirmation email." : null}
        {optedOut ? " This address is unsubscribed." : null}
      </p>

      {optedOut ? null : (
        <>
          <form onSubmit={saveSeason} className="space-y-3">
            <label htmlFor={`${id}-season`} className="block text-sm font-semibold text-stone-800">
              Your season
            </label>
            <SeasonSelect
              id={`${id}-season`}
              value={season}
              onChange={setSeason}
              className="w-full rounded-2xl border border-stone-500 bg-white px-4 py-3 text-stone-950 outline-none transition focus:border-ink focus-visible:ring-2 focus-visible:ring-ink focus-visible:ring-offset-2"
            />
            <button type="submit" disabled={saving} className="button-primary min-h-12 w-full disabled:opacity-70 sm:w-auto">
              Save season
            </button>
          </form>

          <section aria-labelledby={`${id}-unsubscribe`} className="border-t border-line pt-6">
            <h2 id={`${id}-unsubscribe`} className="text-lg font-semibold text-stone-950">
              Unsubscribe
            </h2>
            <p className="mt-2 leading-7 text-stone-700">Stop receiving the Look Palette newsletter.</p>
            {confirmingUnsubscribe ? (
              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                <button type="button" disabled={saving} onClick={unsubscribe} className="button-primary min-h-12 disabled:opacity-70">
                  Yes, unsubscribe me
                </button>
                <button type="button" onClick={() => setConfirmingUnsubscribe(false)} className="button-outline min-h-12">
                  Cancel
                </button>
              </div>
            ) : (
              <button type="button" onClick={() => setConfirmingUnsubscribe(true)} className="button-outline mt-4 min-h-12">
                Unsubscribe
              </button>
            )}
          </section>
        </>
      )}

      <p role="status" className="text-sm font-medium text-stone-800">
        {notice}
      </p>
    </div>
  );
}
