import type { Metadata } from "next";
import { ComingSoonPanel } from "@/components/coming-soon-panel";
import { noindex } from "@/lib/page-metadata";

export const metadata: Metadata = {
  title: "Get Started",
  description: "Look Palette accounts aren't available yet. No account is needed to use the site.",
  robots: noindex,
};

export default function SignUpPage() {
  return (
    <ComingSoonPanel
      title="Accounts aren't available yet"
      description="You don't need an account to use Look Palette. Take the free self-assessment, explore all 12 seasonal palettes and use the image color picker without signing in."
    />
  );
}
