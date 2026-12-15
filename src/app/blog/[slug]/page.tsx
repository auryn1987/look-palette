import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArticleBody } from "@/components/blog/article-body";
import { ArticleCard, ArticleMeta, DraftBadge } from "@/components/blog/article-card";
import { Breadcrumbs } from "@/components/breadcrumbs";
import { PaletteLinks } from "@/components/blog/palette-links";
import { SwatchGrid } from "@/components/swatch-grid";
import { getArticle, getArticles, getRelatedArticles } from "@/lib/blog/articles";
import { blogAuthors } from "@/lib/blog/schema";
import { seasons } from "@/lib/seasons";
import {
  blogPostingJsonLd,
  breadcrumbJsonLd,
  serializeJsonLd,
} from "@/lib/blog/structured-data";

type Params = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return getArticles().map((article) => ({ slug: article.slug }));
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const article = getArticle((await params).slug);

  if (!article) {
    return {};
  }

  const path = `/blog/${article.slug}`;
  const author = blogAuthors[article.author].name;
  const images = article.coverImage ? [{ url: article.coverImage, alt: article.coverAlt }] : undefined;

  return {
    title: article.title,
    description: article.description,
    alternates: { canonical: path },
    authors: [{ name: author }],
    openGraph: {
      type: "article",
      url: path,
      siteName: "Look Palette",
      title: article.title,
      description: article.description,
      section: article.category,
      authors: [author],
      ...(article.publishedAt ? { publishedTime: article.publishedAt } : {}),
      ...(article.updatedAt ? { modifiedTime: article.updatedAt } : {}),
      ...(images ? { images } : {}),
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title: article.title,
      description: article.description,
      ...(images ? { images } : {}),
    },
    ...(article.status === "draft" ? { robots: { index: false, follow: false } } : {}),
  };
}

export default async function ArticlePage({ params }: Params) {
  const article = getArticle((await params).slug);

  if (!article) {
    notFound();
  }

  const related = getRelatedArticles(article);
  const author = blogAuthors[article.author].name;

  return (
    <div className="shell section-space">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: serializeJsonLd([
            blogPostingJsonLd(article),
            breadcrumbJsonLd([
              { name: "Home", path: "/" },
              { name: "Blog", path: "/blog" },
              { name: article.title, path: `/blog/${article.slug}` },
            ]),
          ]),
        }}
      />
      {/* Breadcrumbs, article and next steps share the centred editorial
          column (DESIGN.md, "Page layouts"); related articles use the width. */}
      <div className="editorial">
        <Breadcrumbs
          items={[
            { name: "Home", href: "/" },
            { name: "Blog", href: "/blog" },
            { name: article.title, compactOnPhone: true },
          ]}
        />
      </div>

      <article aria-labelledby="article-title" className="editorial">
        {article.status === "draft" ? (
          <p
            role="note"
            className="mt-6 max-w-3xl rounded-2xl border border-ink bg-white px-4 py-3 text-sm leading-6 text-stone-800"
          >
            <strong>Draft for editorial review.</strong> This article is not
            listed, linked or indexed in production, and its address returns
            “not found” there until it is published.
          </p>
        ) : null}

        <header className="mt-6 max-w-3xl">
          <p className="flex flex-wrap items-center gap-2">
            <span className="eyebrow text-accent">{article.category}</span>
            {article.status === "draft" ? <DraftBadge /> : null}
          </p>
          <h1 id="article-title" className="mt-3 text-balance text-[2.125rem] font-semibold leading-[1.2] text-stone-950 sm:text-5xl sm:leading-[1.1]">
            {article.title}
          </h1>
          <p className="mt-4 text-lg leading-8 text-stone-700 sm:text-xl sm:leading-9">
            {article.description}
          </p>
          <div className="mt-5 space-y-1">
            <p className="text-sm font-semibold text-stone-900">By {author}</p>
            <ArticleMeta article={article} />
          </div>
        </header>

        {article.coverImage ? (
          <div className="relative mt-8 aspect-[16/9] max-w-4xl overflow-hidden rounded-4xl bg-ink-soft">
            <Image
              src={article.coverImage}
              alt={article.coverAlt ?? ""}
              fill
              priority
              sizes="(min-width: 1024px) 56rem, 100vw"
              className="object-cover"
            />
          </div>
        ) : null}

        <div className="mt-10 max-w-3xl">
          <ArticleBody blocks={article.body} />
        </div>

        {article.capsule.length > 0 ? (
          <section aria-labelledby="article-capsule" className="mt-14 max-w-4xl">
            <h2 id="article-capsule" className="text-2xl font-semibold text-stone-950">
              The capsule
            </h2>
            <p className="mt-2 leading-7 text-stone-700">
              Every piece in a color from the {seasons[article.palettes[0]].name} palette.
            </p>
            <div className="mt-5">
              <SwatchGrid
                colors={article.capsule.map((item) => item.color)}
                names={article.capsule.map((item) => item.piece)}
                label={`${seasons[article.palettes[0]].name} capsule pieces and colors`}
              />
            </div>
          </section>
        ) : null}

        {article.palettes.length > 0 ? (
          <section aria-labelledby="article-palettes" className="mt-14 max-w-4xl">
            <h2 id="article-palettes" className="text-2xl font-semibold text-stone-950">
              Palette guides in this article
            </h2>
            <div className="mt-5">
              <PaletteLinks slugs={article.palettes} />
            </div>
          </section>
        ) : null}
      </article>

      <aside
        aria-labelledby="article-next-steps"
        className="editorial mt-14 rounded-[1.25rem] bg-ink px-4 py-8 text-white sm:px-10 sm:py-10"
      >
        <h2 id="article-next-steps" className="text-3xl font-semibold">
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
      </aside>

      {related.length > 0 ? (
        <section aria-labelledby="related-articles" className="mt-14">
          <h2 id="related-articles" className="text-2xl font-semibold text-stone-950">
            More articles
          </h2>
          <ul className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((other) => (
              <li key={other.slug}>
                <ArticleCard article={other} headingLevel={3} />
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
