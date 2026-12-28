import { LegalDocumentPage } from "@/components/legal-document-page";
import { getLegalDocument } from "@/lib/legal/documents";
import { pageMetadata } from "@/lib/page-metadata";

const legal = getLegalDocument("terms-of-use");

// The Terms of Use keep the original address, /terms-and-conditions, so
// existing links keep working.
export const metadata = pageMetadata({
  path: "/terms-and-conditions",
  title: legal.title,
  description: legal.description,
});

export default function TermsOfUsePage() {
  return <LegalDocumentPage slug="terms-of-use" path="/terms-and-conditions" />;
}
