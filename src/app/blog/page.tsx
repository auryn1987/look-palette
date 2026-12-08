import type { Metadata } from "next";
import Link from "next/link";
import { ArticleCard } from "@/components/blog/article-card";
import { Breadcrumbs } from "@/components/blog/breadcrumbs";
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
    <div className="shell section-space">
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
      <Breadcrumbs items={[{ name: "Home", href: "/" }, { name: "Blog" }]} />

      <header className="mt-6 max-w-3xl">
        <p className="eyebrow text-accent">Look Palette Blog</p>
        <h1 className="mt-3 text-balance text-[2.125rem] font-semibold leading-[1.2] text-stone-950 sm:text-5xl sm:leading-[1.1]">
          Seasonal color, explained
        </h1>
        <p className="mt-4 text-lg leading-8 text-stone-600">
          Practical guides to seasonal color analysis and the 12 seasons, and
          to choosing clothing colors that suit you.
        </p>
      </header>

      {articles.length > 0 ? (
        <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {articles.map((article) => (
            <li key={article.slug}>
              <ArticleCard article={article} />
            </li>
          ))}
        </ul>
      ) : (
        <div className="surface mt-10 rounded-4xl p-6 sm:p-10">
          <h2 className="text-2xl font-semibold text-stone-950">The first articles are on their way</h2>
          <p className="mt-3 max-w-2xl leading-7 text-stone-600">
            In the meantime, the palette guides and the free self-assessment
            are ready to use.
          </p>
        </div>
      )}

      <section
        aria-labelledby="blog-next-steps"
        className="mt-12 rounded-4xl bg-ink px-6 py-10 text-white sm:px-10"
      >
        <h2 id="blog-next-steps" className="text-3xl font-semibold">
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
  );
}
