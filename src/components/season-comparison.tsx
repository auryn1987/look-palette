"use client";

import Link from "next/link";
import { useId, useState } from "react";
import { type SeasonSlug, paletteGuidePath, seasons } from "@/lib/seasons";
import {
  axisLevelNames,
  axisNames,
  distinguishingCharacteristic,
  paletteAxes,
  paletteCharacteristics,
  type PaletteAxis,
} from "@/lib/seasons/compare";

export interface ComparisonOption {
  season: SeasonSlug;
  /** Why this season is offered, e.g. "close alternative" or "sister season". */
  reason?: string;
  /** Column label when this season is shown; defaults to `secondLabel`. */
  label?: string;
}

interface SeasonComparisonProps {
  first: SeasonSlug;
  /** Seasons to compare `first` with. The first one is shown initially. */
  options: ComparisonOption[];
  /** Small labels above each column, e.g. "Your suggested season". */
  firstLabel: string;
  secondLabel: string;
  intro: string;
  palettes: Record<SeasonSlug, { bestColors: readonly string[]; bestNeutrals: readonly string[] }>;
  fromAssessment?: boolean;
}

function Column({
  slug,
  label,
  highlight,
  palette,
  fromAssessment,
}: {
  slug: SeasonSlug;
  label: string;
  highlight: PaletteAxis;
  palette: { bestColors: readonly string[]; bestNeutrals: readonly string[] };
  fromAssessment: boolean;
}) {
  const name = seasons[slug].name;
  const characteristics = paletteCharacteristics(slug);

  return (
    <div className="min-w-0 rounded-[1.25rem] border border-line bg-white p-3 sm:p-5" data-testid={`compare-${slug}`}>
      <p className="text-xs font-semibold uppercase tracking-[0.14em] text-stone-500">{label}</p>
      <h4 className="mt-1 text-lg font-semibold text-stone-950 sm:text-2xl">{name}</h4>

      <dl className="mt-3 space-y-2">
        {paletteAxes.map((axis) => {
          const isDifference = axis === highlight;
          return (
            <div
              key={axis}
              className={isDifference ? "rounded-xl border-2 border-stone-900 px-2 py-1" : "px-2 py-1"}
            >
              <dt className="text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">
                {axisNames[axis]}
                {isDifference ? <span className="sr-only normal-case tracking-normal sm:not-sr-only"> (biggest difference)</span> : null}
              </dt>
              <dd className="text-sm font-semibold text-stone-950 sm:text-base">
                {axisLevelNames[axis][characteristics[axis]]}
              </dd>
            </div>
          );
        })}
      </dl>

      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">Best colors</p>
      <div className="mt-2 grid grid-cols-5 gap-1" aria-hidden="true">
        {palette.bestColors.slice(0, 10).map((color) => (
          <div key={color} className="aspect-square rounded-md border border-black/10" style={{ backgroundColor: color }} />
        ))}
      </div>

      <p className="mt-4 text-xs font-semibold uppercase tracking-[0.12em] text-stone-500">Neutrals</p>
      <div className="mt-2 grid grid-cols-5 gap-1" aria-hidden="true">
        {palette.bestNeutrals.slice(0, 5).map((color) => (
          <div key={color} className="aspect-square rounded-md border border-black/10" style={{ backgroundColor: color }} />
        ))}
      </div>

      <Link
        className="mt-3 inline-flex min-h-11 items-center text-sm font-semibold text-ink underline-offset-4 hover:underline sm:text-base"
        href={paletteGuidePath(slug, { fromAssessment })}
      >
        View the {name} guide -&gt;
      </Link>
    </div>
  );
}

/** Side-by-side view of two seasons' palettes and the characteristic that differs most. */
export function SeasonComparison({
  first,
  options,
  firstLabel,
  secondLabel,
  intro,
  palettes,
  fromAssessment = false,
}: SeasonComparisonProps) {
  const [chosen, setChosen] = useState(options[0].season);
  const groupName = useId();
  const selected = options.find((option) => option.season === chosen) ?? options[0];
  const second = selected.season;
  const difference = distinguishingCharacteristic(first, second);
  const firstName = seasons[first].name;

  return (
    <section className="mt-10" aria-labelledby="comparison-heading">
      <h3 id="comparison-heading" className="text-2xl font-semibold text-stone-950">
        Compare close seasons
      </h3>
      <p className="mt-2 max-w-3xl leading-7 text-stone-600">{intro}</p>

      {options.length > 1 ? (
        <fieldset className="mt-4">
          <legend className="text-sm font-semibold text-stone-800">Compare {firstName} with</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {options.map(({ season, reason }) => (
              <div key={season}>
                <input
                  type="radio"
                  className="peer sr-only"
                  id={`${groupName}-${season}`}
                  name={groupName}
                  value={season}
                  checked={season === second}
                  onChange={() => setChosen(season)}
                />
                <label
                  htmlFor={`${groupName}-${season}`}
                  className="inline-flex max-w-full flex-wrap min-h-11 cursor-pointer items-center rounded-full border border-stone-300 bg-white px-4 py-2 text-sm font-semibold text-stone-900 peer-checked:border-stone-950 peer-checked:bg-stone-950 peer-checked:text-white peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink"
                >
                  {seasons[season].name}
                  {reason ? <span className="ml-1 font-normal opacity-80">· {reason}</span> : null}
                </label>
              </div>
            ))}
          </div>
        </fieldset>
      ) : null}

      <p className="mt-5 rounded-xl bg-stone-50 px-4 py-3 leading-7 text-stone-800" aria-live="polite">
        <strong>Biggest difference between the palettes: {axisNames[difference.axis].toLowerCase()}.</strong> {difference.summary}
      </p>

      <div className="mt-4 grid grid-cols-2 max-[19rem]:grid-cols-1 gap-2 sm:gap-5">
        <Column
          slug={first}
          label={firstLabel}
          highlight={difference.axis}
          palette={palettes[first]}
          fromAssessment={fromAssessment}
        />
        <Column
          slug={second}
          label={selected.label ?? secondLabel}
          highlight={difference.axis}
          palette={palettes[second]}
          fromAssessment={fromAssessment}
        />
      </div>
    </section>
  );
}
