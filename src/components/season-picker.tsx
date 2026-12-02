import Image from "next/image";
import Link from "next/link";
import { heroSeasonalPalettes } from "@/lib/data/heroSeasonalPalettes";

/**
 * "I know my season": all 12 seasons as links to their palette guides,
 * grouped by family. No questions, account or email needed.
 */
export function SeasonPicker() {
  return (
    <div className="space-y-10">
      {heroSeasonalPalettes.map((family) => (
        <section key={family.key} aria-labelledby={`season-family-${family.key}`}>
          <h3 id={`season-family-${family.key}`} className="eyebrow mb-4 text-accent">
            {family.name}
          </h3>
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {family.subtypes.map((palette) => (
              <li key={palette.slug}>
                <Link
                  href={`/palettes/${palette.slug}`}
                  className="surface group block h-full overflow-hidden rounded-[1.75rem] transition hover:-translate-y-0.5 hover:shadow-[0_24px_60px_rgba(51,38,22,0.12)] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-brand"
                >
                  <div className="relative aspect-[4/3] overflow-hidden">
                    <Image
                      src={palette.image}
                      alt=""
                      fill
                      sizes="(min-width: 1024px) 30vw, (min-width: 640px) 45vw, 100vw"
                      className="object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>
                  <div className="grid grid-cols-5" aria-hidden="true">
                    {palette.bestColors.slice(0, 5).map((color) => (
                      <div key={color} className="h-4" style={{ backgroundColor: color }} />
                    ))}
                  </div>
                  <div className="p-5">
                    <p className="text-xl font-semibold text-stone-950">{palette.name}</p>
                    <p className="mt-3 text-sm leading-7 text-stone-600">{palette.shortDescription}</p>
                    <span className="mt-4 inline-flex text-sm font-semibold text-brand">
                      View the {palette.name} palette -&gt;
                    </span>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
