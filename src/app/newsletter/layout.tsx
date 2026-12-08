import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { isNewsletterEnabled, newsletterLaunched } from "@/lib/newsletter/access";

// Not launched: every newsletter page 404s in production, and previews are
// never indexed. Metadata is gated too, so a production 404 carries nothing
// from the newsletter.
export function generateMetadata(): Metadata {
  if (!isNewsletterEnabled()) return {};
  return newsletterLaunched ? {} : { robots: { index: false, follow: false } };
}

export default function NewsletterLayout({ children }: { children: ReactNode }) {
  if (!isNewsletterEnabled()) notFound();
  return children;
}
