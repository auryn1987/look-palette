import type { Metadata } from "next";
import Link from "next/link";
import { ArticleCard } from "@/components/blog/article-card";
import { PageHeader } from "@/components/page-header";
import { getArticles, getPublishedArticles } from "@/lib/blog/articles";
import { breadcrumbJsonLd, serializeJsonLd } from "@/lib/blog/structured-data";

const description =
  "Guides to seasonal color analysis: how the 12 seasons work, how to read a palette, and how to choose clothing colors that suit you.";

export function generateMetadata(): Metadata {
  return {
    title: "Blog: Seasonal Color Guides",
    description,
    alternates: { canonical: "/blog" },
    openGraph: {
      type: "website",
      url: "/blog",
      siteName: "Look Palette",
      title: "Look Palette Blog: Seasonal Color Guides",
      description,
    },
    twitter: { card: "summary", title: "Look Palette Blog: Seasonal Color Guides", description },
    // Until an article is published, the index is an empty page; keep it out
    // of search results (and the sitemap) until then.
    ...(getPublishedArticles().length === 0 ? { robots: { index: false, follow: true } } : {}),
  };
}

export default function BlogIndexPage() {
  const articles = getArticles();

  return (
    <div>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd(
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Blog", path: "/blog" },
            ]),
          ),
        }}
      />
      <PageHeader
        title="Seasonal color, explained"
        description={
          <p>
            Practical guides to seasonal color analysis and the 12 seasons, and to choosing clothing colors that
            suit you.
          </p>
        }
        breadcrumbs={[{ name: "Home", href: "/" }, { name: "Blog" }]}
      />

      <div className="shell section-space">
        {articles.length > 0 ? (
          <ul className="grid gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
            {articles.map((article) => (
              <li key={article.slug}>
                <ArticleCard article={article} />
              </li>
            ))}
          </ul>
        ) : (
          <div className="card">
            <h2 className="text-2xl font-semibold text-stone-950">The first articles are on their way</h2>
            <p className="mt-3 max-w-2xl leading-7 text-stone-600">
              In the meantime, the palette guides and the free self-assessment
              are ready to use.
            </p>
          </div>
        )}

        <section
          aria-labelledby="blog-next-steps"
          className="mt-10 rounded-[1.25rem] bg-ink px-4 py-8 text-white sm:mt-12 sm:px-10 sm:py-10"
        >
          <h2 id="blog-next-steps" className="text-2xl font-semibold sm:text-3xl">
            Explore your palette
          </h2>
          <p className="mt-3 max-w-2xl leading-7 text-white/78">
            Know your season? Open its palette guide. Not sure? The free
            self-assessment suggests one, with no photo, account or email needed.
          </p>
          <div className="mt-6 flex flex-col gap-3 sm:flex-row">
            <Link className="button-secondary border-white! bg-white! text-ink!" href="/palettes">
              Browse palette guides
            </Link>
            <Link className="button-secondary" href="/tools/seasonal-color-analysis">
              Find your season
            </Link>
          </div>
        </section>
      </div>
    </div>
  );
}
