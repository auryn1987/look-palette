import { loadLegacyPage } from "@/lib/legacy-content";
import { PageHeader } from "@/components/page-header";
import { cn } from "@/lib/utils";

interface StaticLegacyPageProps {
  routeSegments: string[];
  hero?: {
    title: string;
    description: string;
  };
  /**
   * `prose` (default): the centred editorial column, header included, for
   * the legal pages, with FAQ-style section rules; `wide`: the full content
   * width.
   */
  layout?: "prose" | "wide";
  transformHtml?: (html: string) => string;
}

export async function StaticLegacyPage({
  routeSegments,
  hero,
  layout = "prose",
  transformHtml,
}: StaticLegacyPageProps) {
  const page = await loadLegacyPage(routeSegments);
  const html = (transformHtml ?? ((value) => value))(
    hero ? page.html.replace(/^<header[\s\S]*?<\/header>\s*/i, "") : page.html,
  )
    // The page already has a <main>; the legacy one would be a second.
    .replace(/<main\b/g, "<div")
    .replace(/<\/main>/g, "</div>")
    // The legacy wrappers' own padding, margins and widths would double the
    // shell's and indent the text from the header's left edge.
    .replace(/(<div class=")([^"]*)"/g, (_, start: string, classes: string) =>
      `${start}${classes
        .split(/\s+/)
        .filter((name) => !/^((sm|md|lg):)?(p[xy]|mx|mb|max-w)-/.test(name))
        .join(" ")}"`,
    )
    // Spacing markup only, not text: section spacing comes from the CSS, and
    // the blank lines between lettered clauses become paragraphs.
    .replace(/(<h2\b[^>]*>)\s*<br\s*\/?>/g, "$1")
    .replace(/(<\/p>)(\s*<br\s*\/?>)+\s*(?=<h2\b)/g, "$1")
    .replace(/\s*<br\s*\/?>\s*<br\s*\/?>\s*/g, "</p><p>");

  return (
    <div>
      {hero ? (
        <PageHeader
          title={hero.title}
          description={<p>{hero.description}</p>}
          breadcrumbs={[{ name: "Home", href: "/" }, { name: hero.title }]}
          layout={layout === "prose" ? "editorial" : "wide"}
        />
      ) : null}
      {/* On the page background, not in a card: the legacy markup has its
          own panels, and a card around them would nest cards. */}
      <div className={layout === "prose" ? "shell pt-6 pb-10 sm:pb-12 lg:pt-8 lg:pb-16" : "shell section-space"}>
        <div
          className={cn("legacy-content", layout === "prose" && "editorial legal-document")}
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </div>
  );
}
