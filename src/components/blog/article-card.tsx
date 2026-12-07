import Image from "next/image";
import Link from "next/link";
import { formatArticleDate, type Article } from "@/lib/blog/articles";
import { getPaletteSummary } from "@/lib/site-data";

export function ArticleMeta({ article }: { article: Article }) {
  return (
    <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-stone-600">
      {article.publishedAt ? (
        <time dateTime={article.publishedAt}>{formatArticleDate(article.publishedAt)}</time>
      ) : (
        <span>Not yet published</span>
      )}
      <span aria-hidden="true">·</span>
      <span>{article.readingMinutes} min read</span>
    </p>
  );
}

export function ArticleCard({
  article,
  headingLevel = 2,
}: {
  article: Article;
  headingLevel?: 2 | 3;
}) {
  const Heading = headingLevel === 2 ? "h2" : "h3";

  return (
    <article className="group relative flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-black/10 bg-white transition-shadow hover:shadow-[var(--shadow-card)] has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-ink">
      {article.coverImage ? (
        <div className="relative aspect-[16/9] bg-ink-soft">
          <Image
            src={article.coverImage}
            alt=""
            fill
            sizes="(min-width: 1024px) 36vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover"
          />
        </div>
      ) : article.palettes.length > 0 ? (
        <PaletteCover article={article} />
      ) : null}
      <div className="flex flex-1 flex-col p-6">
        <p className="flex flex-wrap items-center gap-2">
          <span className="eyebrow text-accent">{article.category}</span>
          {article.status === "draft" ? <DraftBadge /> : null}
        </p>
        <Heading className="mt-3 text-2xl font-semibold leading-snug text-stone-950">
          {/* The whole card is clickable through this link's ::after. */}
          <Link
            className="after:absolute after:inset-0 after:rounded-[1.75rem] focus-visible:outline-none group-focus-within:underline group-hover:underline underline-offset-4"
            href={`/blog/${article.slug}`}
          >
            {article.title}
          </Link>
        </Heading>
        <p className="mt-3 flex-1 leading-7 text-stone-600">{article.description}</p>
        <div className="mt-5">
          <ArticleMeta article={article} />
        </div>
      </div>
    </article>
  );
}

export function DraftBadge() {
  return (
    <span className="rounded-full border border-ink px-2.5 py-0.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink">
      Draft
    </span>
  );
}

/**
 * Stands in for a cover image: a column of colors from each palette guide the
 * article discusses, so the card shows the seasons it is about.
 */
function PaletteCover({ article }: { article: Article }) {
  const columns = article.palettes.flatMap((slug) => {
    const summary = getPaletteSummary(slug);
    return summary ? [{ slug, colors: summary.bestColors.slice(0, 4) }] : [];
  });

  return (
    <div aria-hidden="true" className="flex aspect-[16/9] bg-ink-soft">
      {columns.map((column) => (
        <div key={column.slug} className="flex flex-1 flex-col">
          {column.colors.map((color) => (
            <span key={color} className="flex-1" style={{ backgroundColor: color }} />
          ))}
        </div>
      ))}
    </div>
  );
}
