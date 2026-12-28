import Image from "next/image";
import Link from "next/link";
import { formatArticleDate, type Article } from "@/lib/blog/articles";
import { allPaletteSummaries, getPaletteSummary } from "@/lib/site-data";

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
    <article className="group relative flex h-full flex-col overflow-hidden bg-white has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-ink">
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
      ) : (
        <PaletteCover article={article} />
      )}
      <div className="flex flex-1 flex-col p-6">
        <p className="flex flex-wrap items-center gap-2">
          <span className="eyebrow text-accent">{article.category}</span>
          <StatusBadge article={article} />
        </p>
        <Heading className="mt-3 card-title">
          {/* The whole card is clickable through this link's ::after. */}
          <Link
            className="after:absolute after:inset-0 focus-visible:outline-none group-focus-within:underline group-hover:underline underline-offset-4"
            href={`/blog/${article.slug}`}
          >
            {article.title}
          </Link>
        </Heading>
        <p className="mt-3 leading-7 text-stone-600">{article.description}</p>
        <div className="mt-5">
          <ArticleMeta article={article} />
        </div>
      </div>
    </article>
  );
}

/** Marks work that isn't live yet, on staging and locally. */
export function StatusBadge({ article }: { article: Article }) {
  if (article.status === "published") return null;

  return (
    <span className="border border-ink px-2.5 py-0.5 text-xs font-semibold uppercase tracking-[0.12em] text-ink">
      {article.status}
    </span>
  );
}

function PaletteCover({ article }: { article: Article }) {
  const palettes = article.palettes.map(getPaletteSummary).filter((palette) => palette !== undefined);
  const colors = palettes.length
    ? palettes.flatMap(({ bestColors }) => bestColors.slice(0, Math.max(1, Math.floor(10 / palettes.length))))
    : allPaletteSummaries.map(({ bestColors }) => bestColors[0]);

  return (
    <div aria-hidden="true" className="flex h-5">
      {colors.map((color, index) => (
        <span key={index} className="flex-1" style={{ backgroundColor: color }} />
      ))}
    </div>
  );
}
