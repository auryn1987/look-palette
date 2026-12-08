import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { isNewsletterEnabled } from "@/lib/newsletter/access";

export function generateMetadata(): Metadata {
  return isNewsletterEnabled() ? { title: "Subscription confirmed" } : {};
}

/**
 * Where the email provider sends people after they click the confirmation
 * link. Static: visiting it proves nothing, and nothing is recorded here (the
 * subscription is confirmed from the provider's own state).
 */
export default function NewsletterConfirmedPage() {
  // Gated here as well as in the layout, so a production build renders
  // nothing from this page, not even in its RSC payload.
  if (!isNewsletterEnabled()) notFound();

  return (
    <div className="shell section-space">
      <div className="surface mx-auto max-w-2xl rounded-4xl p-6 sm:p-10">
        <h1 className="text-3xl font-semibold text-stone-950 sm:text-4xl">Thanks for confirming</h1>
        <p className="mt-4 text-lg leading-8 text-stone-700">
          Your email address is confirmed and the next issue will come to your inbox. Every issue has
          a link to change your season or unsubscribe.
        </p>
        <div className="mt-8 flex flex-col gap-3 sm:flex-row">
          <Link href="/palettes" className="button-primary">
            Browse the palette guides
          </Link>
          <Link href="/" className="button-outline">
            Back to Look Palette
          </Link>
        </div>
      </div>
    </div>
  );
}
