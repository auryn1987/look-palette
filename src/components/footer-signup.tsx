"use client";

import { usePathname } from "next/navigation";
import { EarlyAccessForm } from "@/components/early-access-form";

/**
 * Pages with their own shopping-updates form, and its anchor. On these the
 * footer links to that form instead of repeating it (DESIGN.md, "Email
 * signup"), so a page never shows two signup forms.
 */
const inPageForms: Record<string, string> = {
  "/": "#shopping-updates",
  "/tools/seasonal-color-analysis": "#early-access",
};

export function ShoppingUpdatesLink() {
  const anchor = inPageForms[usePathname()];
  if (!anchor) return null;
  return (
    <a href={anchor} aria-label="Shopping updates — Notify me when shopping launches">
      Shopping updates
    </a>
  );
}

export function FooterSignup() {
  if (inPageForms[usePathname()]) return null;

  return (
    <div className="footer-signup">
      <div>
        <h2 className="section-title">Shop your colors <em>soon.</em></h2>
        <p className="mt-3 max-w-lg text-sm leading-7 text-stone-600">
          Optional: hear when Look Palette&apos;s upcoming seasonal shopping features are ready to try. Not needed
          for the free assessment.
        </p>
      </div>
      <EarlyAccessForm theme="light" source="footer" buttonLabel="Notify me" />
    </div>
  );
}
