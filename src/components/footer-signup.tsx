"use client";

import { usePathname } from "next/navigation";
import { EarlyAccessForm } from "@/components/early-access-form";

/**
 * Pages with their own shopping-updates form, and its anchor. On these the
 * footer links to that form instead of repeating it (DESIGN.md, "Email
 * signup"), so a page never shows two signup forms.
 */
const inPageForms: Record<string, string> = {
  "/tools/seasonal-color-analysis": "#early-access",
};

// Keep the keyboard shortcut in the utility row, away from the form itself.
export function HomeShoppingLink() {
  if (usePathname() !== "/") return null;
  return (
    <a href="#shopping-updates" aria-label="Shopping updates — Notify me when shopping launches">
      Shopping updates
    </a>
  );
}

export function FooterSignup() {
  const path = usePathname();
  if (path === "/") return null;
  const anchor = inPageForms[path];

  if (anchor) {
    return (
      <p className="flex flex-wrap items-center gap-x-6">
        <span className="text-sm font-semibold uppercase tracking-[0.16em] text-stone-600">Shopping updates</span>
        <a
          className="inline-flex min-h-11 items-center text-sm font-semibold underline underline-offset-4"
          // The target section has tabIndex={-1}, so following the link
          // focuses it (HTML's fragment navigation) and the next Tab goes into
          // the form. Without that, focus stayed on this link and Tab went on
          // through the footer.
          href={anchor}
        >
          Notify me when shopping launches
        </a>
      </p>
    );
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr]">
      <div>
        <p className="text-sm font-semibold uppercase tracking-[0.16em] text-stone-600">Shopping updates</p>
        <p className="mt-3 max-w-lg text-sm leading-7 text-stone-600">
          Optional: hear when Look Palette&apos;s upcoming seasonal shopping features are ready to try. Not needed
          for the free assessment.
        </p>
      </div>
      <EarlyAccessForm theme="light" source="footer" buttonLabel="Notify me" />
    </div>
  );
}
