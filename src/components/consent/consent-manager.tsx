"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, useSyncExternalStore } from "react";
import {
  OPEN_PREFERENCES_EVENT,
  readConsentRaw,
  subscribeConsent,
  writeConsent,
} from "@/components/consent/consent-store";
import {
  type VendorIds,
  liveVendorIds,
  loadCategory,
  loadedCategories,
  mockVendorIds,
  removeCookies,
  revokeCategory,
} from "@/components/consent/vendors";
import { isAssessmentContinuation, isTrackerFreePath } from "@/lib/analytics-routes";
import type { ConsentMode } from "@/lib/app-environment";
import {
  type ConsentChoice,
  type StoredConsent,
  acceptAll,
  consentCategories,
  parseConsent,
  rejectAll,
} from "@/lib/consent";

// Decided once, as this document starts, before the origin banner can remove
// `?from=assessment` from the address.
const documentContinuesAssessment =
  typeof window !== "undefined" && isAssessmentContinuation(window.location.href, document.referrer);

const vendorIds: Record<Exclude<ConsentMode, "off" | "inert">, VendorIds> = {
  live: liveVendorIds,
  mock: mockVendorIds,
};

/**
 * Applies the stored choice: loads consented vendors, and removes the
 * first-party cookies of the rest. Turning off a category whose vendors are
 * already running in this document asks them to stop, then reloads, because
 * a loaded script cannot be unloaded.
 */
function useApplyConsent(mode: ConsentMode, consent: StoredConsent | null | undefined, trackerFree: boolean) {
  useEffect(() => {
    if (consent === undefined || (mode !== "live" && mode !== "mock")) return;
    const ids = vendorIds[mode];
    const withdrawn = consentCategories.filter((category) => loadedCategories().has(category) && !consent?.[category]);
    if (withdrawn.length > 0) {
      for (const category of withdrawn) revokeCategory(category, ids);
      window.location.reload();
      return;
    }
    for (const category of consentCategories) {
      if (!consent?.[category]) removeCookies(category);
    }
    if (trackerFree || documentContinuesAssessment) return;
    for (const category of consentCategories) {
      if (consent?.[category]) loadCategory(category, ids);
    }
  }, [mode, consent, trackerFree]);
}

/** Keeps focused elements from scrolling under the fixed banner (WCAG 2.4.11). */
function useReserveSpace(element: HTMLElement | null) {
  useEffect(() => {
    if (!element) return;
    const root = document.documentElement;
    const observer = new ResizeObserver(() => {
      root.style.scrollPaddingBottom = `${element.offsetHeight + 16}px`;
    });
    observer.observe(element);
    return () => {
      observer.disconnect();
      root.style.scrollPaddingBottom = "";
    };
  }, [element]);
}

const buttonClass = "button-primary min-h-11 w-full sm:w-auto";
// The banner's Reject all / Accept all: the same style, half width each on a phone.
const bannerButtonClass = "button-primary min-h-11 w-full px-3! sm:w-auto sm:px-[1.3rem]!";

/**
 * The consent banner, the "Privacy choices" dialog and the loader for GA4,
 * Clarity and the Meta Pixel. Rendered by the root layout unless the consent
 * mode is `off`. Nothing renders on the server, so no tracker can be part of
 * a page's HTML, and nothing loads before the stored choice has been read.
 *
 * The self-assessment never loads trackers, whatever the choice, and nor
 * does a document that directly continues it (see `isAssessmentContinuation`).
 */
export function ConsentManager({ mode }: { mode: Exclude<ConsentMode, "off"> }) {
  // undefined on the server and during hydration: not read yet.
  const raw = useSyncExternalStore(subscribeConsent, readConsentRaw, () => undefined);
  const consent = useMemo(() => (raw === undefined ? undefined : parseConsent(raw)), [raw]);
  const trackerFree = isTrackerFreePath(usePathname());
  const [preferencesOpen, setPreferencesOpen] = useState(false);
  const [announcement, setAnnouncement] = useState("");
  const [banner, setBanner] = useState<HTMLElement | null>(null);

  useApplyConsent(mode, consent, trackerFree);

  useEffect(() => {
    const open = () => setPreferencesOpen(true);
    window.addEventListener(OPEN_PREFERENCES_EVENT, open);
    return () => window.removeEventListener(OPEN_PREFERENCES_EVENT, open);
  }, []);

  const showBanner = consent === null && !trackerFree;
  useReserveSpace(showBanner ? banner : null);

  function save(choice: ConsentChoice) {
    // A choice made from the banner removes it, and with it the control that
    // had focus (a closing dialog cannot return focus to it either).
    const bannerClosing = showBanner;
    setAnnouncement("");
    writeConsent(choice);
    setPreferencesOpen(false);
    setTimeout(() => {
      const main = document.querySelector("main");
      if (bannerClosing && main && !main.contains(document.activeElement)) {
        main.tabIndex = -1;
        main.focus({ preventScroll: true });
      }
      setAnnouncement("Your privacy choices have been saved.");
    }, 50);
  }

  return (
    <>
      <p role="status" className="sr-only">
        {announcement}
      </p>
      {showBanner ? (
        <section
          ref={setBanner}
          aria-labelledby="consent-banner-heading"
          className="fixed inset-x-0 bottom-0 z-50 max-h-[70vh] overflow-y-auto border-t border-black/10 bg-white pb-[env(safe-area-inset-bottom)]"
        >
          {/* Compact on phones (T14.1): Reject all and Accept all side by side,
              equal in size and style, with Choose as a text button after them. */}
          <div className="shell flex flex-col gap-3 py-3 sm:gap-4 sm:py-4 lg:flex-row lg:items-center lg:gap-8">
            <div className="flex-1">
              <h2 id="consent-banner-heading" className="font-semibold text-stone-950">
                Your privacy choices
              </h2>
              <p className="mt-1 text-sm leading-5 text-stone-700 sm:leading-6">
                With your permission, we use analytics (Google Analytics and Microsoft Clarity) to understand how
                the site is used, and the Meta Pixel to measure our advertising. They stay off unless you turn them
                on, and they never run on the self-assessment.{" "}
                <Link href="/privacy-policy" className="font-semibold text-stone-950 underline underline-offset-2">
                  Privacy policy
                </Link>
              </p>
            </div>
            <div className="grid grid-cols-[1fr_1fr_auto] gap-2 sm:flex sm:flex-row sm:flex-wrap sm:items-center">
              <button type="button" className={bannerButtonClass} onClick={() => save(rejectAll)}>
                Reject all
              </button>
              <button type="button" className={bannerButtonClass} onClick={() => save(acceptAll)}>
                Accept all
              </button>
              <button
                type="button"
                className="min-h-11 px-2 text-sm font-semibold text-stone-950 underline underline-offset-4 sm:px-4"
                onClick={() => setPreferencesOpen(true)}
              >
                Choose
              </button>
            </div>
          </div>
        </section>
      ) : null}
      {preferencesOpen ? (
        <PreferencesDialog
          initial={consent ?? rejectAll}
          trackerFree={trackerFree || documentContinuesAssessment}
          onSave={save}
          onClose={() => setPreferencesOpen(false)}
        />
      ) : null}
    </>
  );
}

const categoryText: Record<keyof ConsentChoice, { title: string; body: string }> = {
  analytics: {
    title: "Analytics",
    body:
      "Google Analytics counts visits and the pages people use. Microsoft Clarity records how pages are used, " +
      "including clicks, scrolling and what is on screen, so we can find problems. Never used on the self-assessment.",
  },
  advertising: {
    title: "Advertising",
    body:
      "The Meta Pixel tells Meta (Facebook and Instagram) that you visited, so we can measure our ads on " +
      "those services. Never used on the self-assessment.",
  },
};

function PreferencesDialog({
  initial,
  trackerFree,
  onSave,
  onClose,
}: {
  initial: ConsentChoice;
  trackerFree: boolean;
  onSave: (choice: ConsentChoice) => void;
  onClose: () => void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [draft, setDraft] = useState<ConsentChoice>({ analytics: initial.analytics, advertising: initial.advertising });
  const id = useId();

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    // A modal dialog makes the rest of the page inert and closes on Escape.
    const opener = document.activeElement;
    element.showModal();
    return () => {
      element.close();
      // The dialog unmounts before the browser could return focus itself.
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus();
    };
  }, []);

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      // Escape fires `cancel` synchronously; `close` follows in a later task,
      // which could otherwise shut a dialog reopened in between.
      onCancel={onClose}
      onClose={onClose}
      className="m-auto w-[min(100%-2rem,36rem)] max-h-[min(100%-2rem,48rem)] bg-white p-0 text-stone-950"
    >
      <div className="p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <h2 id={`${id}-title`} className="section-title">
            Privacy choices
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 border border-stone-300 px-4 text-sm font-semibold hover:border-stone-500"
          >
            Close
          </button>
        </div>
        <p className="mt-3 text-sm leading-6 text-stone-700">
          Choose which optional services may run when you browse Look Palette. You can change this at any time from
          “Privacy choices” at the bottom of every page.
        </p>

        <div className="mt-5 space-y-4">
          <div className="border-t border-line py-3">
            <p className="font-semibold">Strictly necessary (always on)</p>
            <p className="mt-1 text-sm leading-6 text-stone-700">
              Remembering these choices in your browser, and your self-assessment progress if you choose to save it.
              Neither is sent to us or to anyone else.
            </p>
            <p className="mt-1 text-sm leading-6 text-stone-700">
              If you save a palette, it stays on this device. You can remove it from My palette.
            </p>
          </div>
          {(Object.keys(categoryText) as (keyof ConsentChoice)[]).map((category) => (
            <div key={category} className="border-t border-line py-3">
              <div className="flex items-start gap-3">
                <input
                  id={`${id}-${category}`}
                  type="checkbox"
                  checked={draft[category]}
                  onChange={(event) => setDraft({ ...draft, [category]: event.target.checked })}
                  aria-describedby={`${id}-${category}-description`}
                  className="mt-1 size-5 shrink-0 accent-[var(--color-ink)]"
                />
                <div>
                  <label htmlFor={`${id}-${category}`} className="font-semibold">
                    {categoryText[category].title}
                  </label>
                  <p id={`${id}-${category}-description`} className="mt-1 text-sm leading-6 text-stone-700">
                    {categoryText[category].body}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>

        <p className="mt-4 text-sm leading-6 text-stone-700">
          Turning a service off reloads the page to stop it, and removes the cookies it stored on lookpalette.com.
          Cookies these services keep on their own websites can only be cleared in your browser settings.
          {trackerFree ? " Nothing optional runs on this page, whatever you choose." : null}
        </p>

        <div className="mt-6 flex flex-col gap-2 sm:flex-row sm:flex-wrap">
          <button type="button" className={buttonClass} onClick={() => onSave(rejectAll)}>
            Reject all
          </button>
          <button type="button" className={buttonClass} onClick={() => onSave(acceptAll)}>
            Accept all
          </button>
          <button type="button" className="button-outline min-h-11 w-full sm:w-auto" onClick={() => onSave(draft)}>
            Save my choices
          </button>
        </div>
      </div>
    </dialog>
  );
}
