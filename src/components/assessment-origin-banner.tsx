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
    <section aria-labelledby="assessment-origin-heading" className="bg-ink-soft">
      <div className="shell flex flex-wrap items-center gap-x-4 pt-2 text-sm sm:pb-2">
        <h2 id="assessment-origin-heading" className="font-semibold">
          Suggested by your self-assessment
        </h2>
        <details className="group open:basis-full">
          <summary className="flex min-h-11 cursor-pointer items-center gap-1 underline underline-offset-4">
            <span aria-hidden="true" className="group-open:hidden">+</span>
            <span aria-hidden="true" className="hidden group-open:inline">−</span>
            About this result
          </summary>
          <p className="measure pb-2 text-base leading-7">{ASSESSMENT_DISCLAIMER}</p>
        </details>
        <Link
          href="/tools/seasonal-color-analysis/quiz"
          className="inline-flex min-h-11 min-w-11 items-center underline underline-offset-4"
        >
          Retake<span className="sr-only"> the self-assessment</span>
        </Link>
        <button
          type="button"
          onClick={dismiss}
          aria-label="Dismiss the self-assessment note"
          className="ml-auto min-h-11 font-semibold underline-offset-4 hover:underline"
        >
          Dismiss
        </button>
      </div>
    </section>
  );
}
