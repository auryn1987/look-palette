import { LegalDocumentPage } from "@/components/legal-document-page";
import { getLegalDocument } from "@/lib/legal/documents";
import { pageMetadata } from "@/lib/page-metadata";

const legal = getLegalDocument("privacy-policy");

export const metadata = pageMetadata({
  path: "/privacy-policy",
  title: legal.title,
  description: legal.description,
});

export default function PrivacyPolicyPage() {
  return <LegalDocumentPage slug="privacy-policy" path="/privacy-policy" />;
}
