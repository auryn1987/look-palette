"use client";

import { useId, useState } from "react";
import { SwatchGrid } from "@/components/swatch-grid";
import {
  getPaletteColors,
  paletteSizes,
  type PaletteSize,
} from "@/lib/site-data";

export function PaletteSizeGrid({ paletteName }: { paletteName: string }) {
  const [selectedSize, setSelectedSize] = useState<PaletteSize>(64);
  const colors = getPaletteColors(paletteName, selectedSize);
  const headingId = useId();

  return (
    <section aria-labelledby={headingId} data-audit="palette">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div>
          <h2 id={headingId} className="text-2xl font-semibold">Color Palette</h2>
          <p className="mt-1 text-stone-600">
            Switch palette size to view a tighter or broader range of recommended
            shades.
          </p>
        </div>
        <label className="flex items-center gap-3 text-sm font-medium text-stone-700">
          Palette size
          <select
            className="min-h-11 rounded-full border border-stone-300 bg-white px-4"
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
      <div className="mt-5">
        <SwatchGrid colors={colors} label={`${paletteName} palette, ${colors.length} colors`} />
      </div>
    </section>
  );
}
