import type { Metadata } from "next";
import { NewsletterPreferences } from "@/components/newsletter/newsletter-preferences";

export const metadata: Metadata = {
  title: "Newsletter preferences",
  // The link carries its token in the URL fragment, which browsers never send
  // to servers or in Referer headers; this is a second safeguard.
  referrer: "no-referrer",
};

export default function NewsletterPreferencesPage() {
  return (
    <div className="shell section-space">
      <div className="surface mx-auto max-w-2xl rounded-4xl p-6 sm:p-10">
        <h1 className="text-3xl font-semibold text-stone-950 sm:text-4xl">Newsletter preferences</h1>
        <div className="mt-6">
          <NewsletterPreferences />
        </div>
      </div>
    </div>
  );
}
