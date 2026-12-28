import type { Metadata } from "next";
import { ComingSoonPanel } from "@/components/coming-soon-panel";
import { noindex } from "@/lib/page-metadata";

export const metadata: Metadata = {
  title: "Dashboard",
  description: "Look Palette accounts and dashboards aren't available yet.",
  robots: noindex,
};

export default function DashboardPage() {
  return (
    <ComingSoonPanel
      title="Dashboards aren't available yet"
      description="Personal accounts and dashboards aren't part of Look Palette yet. Everything on the site is free to use without signing in."
    />
  );
}
