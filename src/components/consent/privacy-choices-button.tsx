"use client";

import { openPrivacyChoices } from "@/components/consent/consent-store";

/** Footer control that reopens the consent preferences. */
export function PrivacyChoicesButton({ className }: { className?: string }) {
  return (
    <button type="button" className={className} onClick={openPrivacyChoices}>
      Privacy choices
    </button>
  );
}
