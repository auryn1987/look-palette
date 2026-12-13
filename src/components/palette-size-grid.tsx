"use client";

import { useId, useState } from "react";
import type { SeasonSlug } from "@/lib/seasons";
import { PaletteActions } from "@/components/palette-actions";
import { SwatchGrid } from "@/components/swatch-grid";
import {
  getPaletteColors,
  paletteSizes,
  type PaletteSize,
} from "@/lib/site-data";

export function PaletteSizeGrid({ slug, paletteName }: { slug: SeasonSlug; paletteName: string }) {
  const [selectedSize, setSelectedSize] = useState<PaletteSize>(64);
  const colors = getPaletteColors(paletteName, selectedSize);
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} data-audit="palette">
      <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
        <h2 id={headingId} className="text-xl font-semibold sm:text-2xl">Color Palette</h2>
        <label className="flex flex-wrap items-center gap-3 text-sm font-medium text-stone-700">
          <span className="max-sm:sr-only">Palette size</span>
          <select
            className="select"
            value={selectedSize}
            onChange={(event) =>
              setSelectedSize(Number(event.target.value) as PaletteSize)
            }
          >
            {paletteSizes.map((size) => (
              <option key={size} value={size}>
                {size} colors
              </option>
            ))}
          </select>
        </label>
      </div>
      <nav aria-label="Palette shortcuts" className="flex flex-wrap gap-x-4 text-sm font-medium sm:gap-x-6">
        {[
          ["#best-colors-heading", "Best Colors"],
          ["#best-neutrals-heading", "Neutrals"],
          ["#avoid", "Avoid"],
          ["#share-heading", "Save"],
        ].map(([href, label]) => (
          <a key={href} href={href} className="inline-flex min-h-11 min-w-11 items-center underline underline-offset-4">
            {label}
          </a>
        ))}
      </nav>
      <div className="mt-1">
        <SwatchGrid colors={colors} label={`${paletteName} palette, ${colors.length} colors`} />
      </div>
      <section aria-labelledby="share-heading" className="mt-6 border-t border-line pt-5">
        <h3 id="share-heading" tabIndex={-1} className="scroll-mt-24 text-xl font-semibold">
          Share or save this palette
        </h3>
        <p className="measure mt-2 leading-7 text-stone-600">
          Download all {colors.length} displayed colors as a PNG on your device. Shared links open the default 64-color guide.
        </p>
        <PaletteActions className="mt-3" slug={slug} name={paletteName} colors={colors} />
      </section>
    </section>
  );
}
