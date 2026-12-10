import Image from "next/image";
import Link from "next/link";
import { cn } from "@/lib/utils";

export interface SeasonCardData {
  name: string;
  slug: string;
  image: string;
  shortDescription: string;
  bestColors: readonly string[];
}

/**
 * A season in a card grid (DESIGN.md, "Image grids"). Mobile shows the
 * portrait, a colour strip and the name; the description appears from tablet
 * up. The name is the card's only link, stretched over the whole card, so
 * there is one tab stop and nothing interactive nested inside it. Its
 * accessible name is "View the <season> palette".
 */
export function SeasonCard({
  season,
  family,
  headingLevel: Heading = "h3",
  desktopImage = "square",
}: {
  season: SeasonCardData;
  /** Shown above the name when the grid isn't grouped by family. */
  family?: string;
  headingLevel?: "h3" | "h4";
  /**
   * `landscape`: a 4:3 crop from desktop up, for the 3-column picker, so the
   * wider cards are no taller than square 4-column ones. Faces sit in the
   * upper middle of the portraits, so the crop keeps them.
   */
  desktopImage?: "square" | "landscape";
}) {
  return (
    <article
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-[1.25rem] border border-line bg-white shadow-[var(--shadow-card)] transition",
        "hover:-translate-y-0.5 hover:shadow-[0_24px_60px_rgba(51,38,22,0.12)]",
        "has-[a:focus-visible]:outline-2 has-[a:focus-visible]:outline-offset-4 has-[a:focus-visible]:outline-ink",
      )}
    >
      <div className={cn("relative aspect-square overflow-hidden bg-stone-100", desktopImage === "landscape" && "lg:aspect-[4/3]")}>
        <Image
          src={season.image}
          alt=""
          fill
          sizes="(min-width: 1024px) 390px, (min-width: 640px) 31vw, 47vw"
          className="object-cover object-[center_35%] transition-transform duration-300 group-hover:scale-[1.03]"
        />
      </div>
      <div className="flex h-2.5 sm:h-3" aria-hidden="true">
        {season.bestColors.slice(0, 5).map((color) => (
          <div key={color} className="flex-1" style={{ backgroundColor: color }} />
        ))}
      </div>
      <div className="flex flex-1 flex-col p-3 sm:p-5">
        {family ? <p className="eyebrow text-accent">{family}</p> : null}
        <Heading className={cn("text-base font-semibold leading-snug text-stone-950 sm:text-xl", family && "mt-1")}>
          <Link
            href={`/palettes/${season.slug}`}
            className="outline-none after:absolute after:inset-0 after:content-['']"
          >
            <span className="sr-only">View the </span>
            {season.name}
            <span className="sr-only"> palette</span>
          </Link>
        </Heading>
        <p className="mt-2 hidden text-sm leading-6 text-stone-600 sm:block">{season.shortDescription}</p>
        <p aria-hidden="true" className="mt-auto hidden pt-4 text-sm font-semibold text-ink sm:block">
          View palette -&gt;
        </p>
      </div>
    </article>
  );
}
