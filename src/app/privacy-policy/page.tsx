import type { Metadata } from "next";
import { LegalDocumentPage } from "@/components/legal-document-page";
import { getLegalDocument } from "@/lib/legal/documents";

const legal = getLegalDocument("privacy-policy");

export const metadata: Metadata = {
  title: legal.title,
  description: legal.description,
};

export default function PrivacyPolicyPage() {
  return <LegalDocumentPage slug="privacy-policy" />;
}
