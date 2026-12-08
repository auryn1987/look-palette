import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { NewsletterPreferences } from "@/components/newsletter/newsletter-preferences";
import { isNewsletterEnabled } from "@/lib/newsletter/access";

export function generateMetadata(): Metadata {
  // The link carries its token in the URL fragment, which browsers never send
  // to servers or in Referer headers; no-referrer is a second safeguard.
  return isNewsletterEnabled() ? { title: "Newsletter preferences", referrer: "no-referrer" } : {};
}

export default function NewsletterPreferencesPage() {
  // Gated here as well as in the layout, so a production build renders
  // nothing from this page, not even in its RSC payload.
  if (!isNewsletterEnabled()) notFound();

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
