"use client";

import { matchPalette } from "@/lib/palette-match";
import { useLibrary, type Palette } from "./palette-library";

/** Season selector shared by the homepage Color Studio and the full tool. */
export function StudioPaletteSelect({ className }: { className?: string }) {
  const { palettes, studioPalette, chooseStudioPalette } = useLibrary();
  return (
    <label className={className} data-clarity-mask="true">
      Your palette
      <select
        className="select"
        value={studioPalette.slug}
        onChange={(event) => chooseStudioPalette(event.target.value)}
      >
        {palettes.map((p) => (
          <option key={p.slug} value={p.slug}>
            {p.name}
          </option>
        ))}
      </select>
    </label>
  );
}

/** How close one garment color is to a palette. Describes the garment, never the visitor. */
export function PaletteComparison({ hex, palette }: { hex: string; palette: Palette }) {
  const match = hex ? matchPalette(hex, palette) : null;
  return (
    <div aria-live="polite" aria-atomic="true" className="comparison" data-clarity-mask="true">
      {match && (
        <>
          <strong>
            {match.verdict} for {palette.name}
          </strong>
          <div className="pair">
            {[hex, match.nearest].map((color, i) => (
              <div key={i}>
                <span style={{ backgroundColor: color }} />
                {i ? "Nearest in palette" : "Garment"}
                <code>{color.toUpperCase()}</code>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
