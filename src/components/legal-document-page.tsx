import { ArticleBody } from "@/components/blog/article-body";
import { PageHeader } from "@/components/page-header";
import { formatLegalDate, getLegalDocument, type LegalSlug } from "@/lib/legal/documents";

/**
 * The Privacy Policy and Terms of Use: the editorial column with FAQ-style
 * section rules (DESIGN.md, T14.2 `.legal-document`). The text comes from
 * content/legal/*.md and is rendered as elements, never as HTML.
 */
export function LegalDocumentPage({ slug, path }: { slug: LegalSlug; path: string }) {
  const legal = getLegalDocument(slug);

  return (
    <div>
      <PageHeader
        title={legal.title}
        description={
          <>
            <p>{legal.description}</p>
            <p className="mt-2 text-sm text-stone-600">
              Last updated: <time dateTime={legal.lastUpdated}>{formatLegalDate(legal.lastUpdated)}</time>
            </p>
          </>
        }
        path={path}
        breadcrumbs={[{ name: "Home", href: "/" }, { name: legal.title }]}
        layout="editorial"
      />
      <div className="shell pt-6 pb-10 sm:pb-12 lg:pt-8 lg:pb-16">
        <div className="legacy-content editorial legal-document">
          <ArticleBody blocks={legal.blocks} className="legal-body" />
        </div>
      </div>
    </div>
  );
}
