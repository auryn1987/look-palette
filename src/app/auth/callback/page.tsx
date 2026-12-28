import type { Metadata } from "next";
import { ComingSoonPanel } from "@/components/coming-soon-panel";
import { noindex } from "@/lib/page-metadata";

export const metadata: Metadata = {
  title: "Auth Callback",
  description: "Look Palette accounts aren't available yet.",
  robots: noindex,
};

export default function AuthCallbackPage() {
  return (
    <ComingSoonPanel
      title="Sign-in isn't available yet"
      description="Look Palette accounts aren't available yet, so there's nothing to sign in to. Everything on the site is free to use without an account."
    />
  );
}
