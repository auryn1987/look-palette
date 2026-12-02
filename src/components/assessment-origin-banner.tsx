"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ASSESSMENT_DISCLAIMER } from "@/components/season-quiz/copy";

/**
 * Shown on a palette guide reached from the self-assessment
 * (`?from=assessment`). The query only marks the origin; it carries no
 * answers. Dismissing removes it from the URL, so a reload or a copied
 * address-bar link no longer shows the banner.
 */
export function AssessmentOriginBanner({ focusAfterDismissId }: { focusAfterDismissId: string }) {
  const searchParams = useSearchParams();
  const pathname = usePathname();

  if (searchParams.get("from") !== "assessment") {
    return null;
  }

  function dismiss() {
    const rest = new URLSearchParams(searchParams.toString());
    rest.delete("from");
    const query = rest.toString();
    window.history.replaceState(null, "", query ? `${pathname}?${query}` : pathname);
    document.getElementById(focusAfterDismissId)?.focus();
  }

  return (
    <section
      aria-labelledby="assessment-origin-heading"
      className="shell pt-6"
    >
      <div className="flex items-start gap-4 rounded-3xl border border-brand/30 bg-brand-soft p-5">
        <div className="flex-1">
          <h2 id="assessment-origin-heading" className="font-semibold text-stone-950">
            Suggested by your self-assessment
          </h2>
          <p className="mt-1 text-sm leading-7 text-stone-700">{ASSESSMENT_DISCLAIMER}</p>
          <Link
            href="/tools/seasonal-color-analysis/quiz"
            className="mt-1 inline-flex text-sm font-semibold text-brand underline-offset-4 hover:underline"
          >
            Retake the self-assessment
          </Link>
        </div>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss the self-assessment note"
          className="shrink-0 rounded-full border border-stone-300 bg-white px-3 py-1 text-sm font-semibold text-stone-800 hover:border-stone-500"
        >
          Dismiss
        </button>
      </div>
    </section>
  );
}
