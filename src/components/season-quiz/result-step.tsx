"use client";

import Link from "next/link";
import type { RefObject } from "react";
import type { AssessmentResult, Dimension, ExplanationItem } from "@/lib/assessment";
import { dimensions } from "@/lib/assessment";
import { PaletteActions } from "@/components/palette-actions";
import { type ComparisonOption, SeasonComparison } from "@/components/season-comparison";
import { type SeasonSlug, paletteGuidePath, seasons } from "@/lib/seasons";
import { ShopSeasonLink } from "@/components/shop/shop-links";
import { distinguishingCharacteristic, relatedSeasons } from "@/lib/seasons/compare";
import { cn } from "@/lib/utils";
import {
  ASSESSMENT_DISCLAIMER,
  dimensionNames,
  leanComparatives,
  leanWords,
  questionShortNames,
} from "./copy";

export interface SeasonSummary {
  subtitle: string;
  bestColors: readonly string[];
  bestNeutrals: readonly string[];
}

interface ResultStepProps {
  result: AssessmentResult;
  mode: "quick" | "full";
  summaries: Record<SeasonSlug, SeasonSummary>;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onContinueToFull: () => void;
  onBack: () => void;
  onStartOver: () => void;
  /** All 12 seasons, for visitors who'd rather choose for themselves. */
  exitHref: string;
  /** How many questions were answered, for the preliminary-result line. */
  answered: number;
  /** Show a plain link to the newsletter page (preview builds only until launch). */
  newsletterLink?: boolean;
  /** Show "Shop {season} colors" under each result (preview builds only until launch). */
  shopLink?: boolean;
}

const fullExtraQuestions = 7;

/**
 * A suggested season: an even 5-column preview of its best colours and
 * first neutrals (exact palette values, no labels: the guide has those), its
 * one-line summary, the guide as the main action, and quieter share / save
 * actions. On a single result the season name is the page heading, so the
 * card doesn't repeat it.
 */
function SeasonCard({
  slug,
  summary,
  single,
  shopLink = false,
}: {
  slug: SeasonSlug;
  summary: SeasonSummary;
  single?: boolean;
  shopLink?: boolean;
}) {
  const name = seasons[slug].name;
  const preview = [...summary.bestColors.slice(0, 10), ...summary.bestNeutrals.slice(0, 5)];
  // The accessible name starts with the visible text and adds the season.
  const cta = single ? "Explore your palette" : "Explore this palette";

  return (
    <div className="flex flex-col rounded-[1.25rem] border border-line bg-white p-4 sm:p-5">
      {single ? null : <h2 className="mb-3 text-xl font-semibold text-stone-950">{name}</h2>}
      <ul className="grid grid-cols-5 gap-2" aria-hidden="true">
        {preview.map((color, index) => (
          <li
            key={`${color}-${index}`}
            className="aspect-square rounded-lg border border-black/10"
            style={{ backgroundColor: color }}
          />
        ))}
      </ul>
      <p className="mt-4 flex-1 leading-7 text-stone-700">{summary.subtitle}</p>
      {/* The main next step: open the guide. The name says which season. */}
      {/* Primary on a single result; on several, an outline button, so the
          page keeps one primary action (e.g. the full assessment). */}
      <Link
        className={cn(single ? "button-primary" : "button-outline", "mt-4 w-full")}
        href={paletteGuidePath(slug, { fromAssessment: true })}
        aria-label={`${cta}: ${name}`}
      >
        {cta}&nbsp;-&gt;
      </Link>
      {shopLink ? <ShopSeasonLink className="mt-2" season={slug} name={name} /> : null}
      <PaletteActions
        quiet
        className="mt-2"
        slug={slug}
        name={name}
        subtitle={summary.subtitle}
        bestColors={summary.bestColors}
        bestNeutrals={summary.bestNeutrals}
      />
    </div>
  );
}

function describeDimension(item: Extract<ExplanationItem, { type: "dimension" }>) {
  if (item.lean === "balanced") {
    return "Balanced";
  }
  const word = leanWords[item.lean];
  const text = item.strength === "clearly" ? `Clearly ${word}` : `Leans ${word}`;
  return item.limited ? `${text} (limited information)` : text;
}

function Characteristics({ result }: { result: AssessmentResult }) {
  const byDimension = new Map<Dimension, Extract<ExplanationItem, { type: "dimension" }>>();
  for (const item of result.explanation) {
    if (item.type === "dimension") byDimension.set(item.dimension, item);
  }

  return (
    <dl className="grid gap-3 sm:grid-cols-2">
      {dimensions.map((dimension) => {
        const item = byDimension.get(dimension);
        return (
          <div key={dimension} className="rounded-xl border border-stone-200 bg-white p-4">
            <dt className="text-sm font-semibold uppercase tracking-[0.14em] text-stone-500">
              {dimensionNames[dimension]}
            </dt>
            <dd className="mt-1 text-lg font-semibold text-stone-950">
              {item ? describeDimension(item) : "Not enough information"}
            </dd>
            {item && item.topSources.length > 0 ? (
              <dd className="mt-1 text-sm text-stone-600">
                Based mainly on {item.topSources.map((id) => questionShortNames[id] ?? id).join(", ")}
              </dd>
            ) : null}
          </div>
        );
      })}
    </dl>
  );
}

function Notes({ result }: { result: AssessmentResult }) {
  const notes: string[] = [];

  for (const item of result.explanation) {
    if (item.type === "versus" && result.status === "tie") {
      // A tie has no primary, so describe the difference without ranking.
      notes.push(
        `Your coloring: people with ${seasons[item.season].name} and ${seasons[item.other].name} coloring differ most in ${dimensionNames[item.dimension].toLowerCase()}, so your answers about that matter most here. The palette comparison below is separate: it shows how the two palettes' colors differ.`,
      );
    } else if (item.type === "versus" && item.lean !== "balanced") {
      notes.push(
        `${seasons[item.season].name} rather than ${seasons[item.other].name}: on ${dimensionNames[item.dimension].toLowerCase()}, your answers leaned ${leanComparatives[item.lean]}.`,
      );
    }
    if (item.type === "conflict") {
      notes.push(
        `Your answers about ${dimensionNames[item.dimension].toLowerCase()} pointed in different directions, so treat that part of the result with extra caution.`,
      );
    }
    if (item.type === "ambiguous-undertone") {
      notes.push(
        "Olive undertones don't fit neatly into warm or cool, so your undertone comes from your other answers.",
      );
    }
  }

  if (notes.length === 0) {
    return null;
  }

  return (
    <ul className="space-y-2 text-sm leading-7 text-stone-700">
      {notes.map((note) => (
        <li key={note} className="rounded-xl bg-stone-50 px-4 py-3">
          {note}
        </li>
      ))}
    </ul>
  );
}

interface ComparisonSetup {
  first: SeasonSlug;
  options: ComparisonOption[];
  firstLabel: string;
  secondLabel: string;
  intro: string;
}

/**
 * Which seasons to compare. Uses only the engine's own suggestion sets
 * (primary, tied, alternatives) and canonical sister and wheel neighbours;
 * a tie or an unclear result never gets a primary.
 */
function comparisonFor(result: AssessmentResult): ComparisonSetup | null {
  const alternatives: ComparisonOption[] = result.alternatives.map(({ season, close }) => ({
    season,
    reason: close ? "close alternative" : "alternative",
    label: "Also worth comparing",
  }));

  switch (result.status) {
    case "ok": {
      const primary = result.primary!;
      const options = [...alternatives];
      const [sister, ...neighbours] = relatedSeasons(primary);
      const related: ComparisonOption[] = [
        { season: sister, reason: "sister season" },
        ...neighbours.map((season) => ({ season, reason: "neighboring season" })),
      ];
      for (const option of related) {
        if (option.season !== primary && !options.some(({ season }) => season === option.season)) {
          options.push(option);
        }
      }
      return {
        first: primary,
        options,
        firstLabel: "Your suggested season",
        secondLabel: "Compared with",
        intro: `See how ${seasons[primary].name} differs from nearby seasons. If another palette feels more like you, it's worth exploring too.`,
      };
    }
    case "tie": {
      const [first, ...others] = result.tied;
      return {
        first,
        options: [...others.map((season) => ({ season, reason: "joint suggestion" })), ...alternatives],
        firstLabel: "Joint suggestion",
        secondLabel: "Joint suggestion",
        intro: "Your answers fit these seasons equally well. The biggest difference between their palettes may help you choose.",
      };
    }
    case "no-clear-match": {
      const [first, ...others] = result.alternatives.map(({ season }) => season);
      if (others.length === 0) return null;
      return {
        first,
        options: others.map((season) => ({ season })),
        firstLabel: "One of your closest palettes",
        secondLabel: "One of your closest palettes",
        intro: "No single season stood out from your answers. Comparing your closest palettes side by side may help.",
      };
    }
    case "needs-more-answers":
      return null;
  }
}

export function ResultStep({
  result,
  mode,
  summaries,
  headingRef,
  onContinueToFull,
  onBack,
  onStartOver,
  exitHref,
  answered,
  newsletterLink = false,
  shopLink = false,
}: ResultStepProps) {
  const quick = mode === "quick";
  const names = (slugs: SeasonSlug[]) => slugs.map((slug) => seasons[slug].name);

  let heading: string;
  let suggested: string | null = null;
  let intro: string;
  let shown: SeasonSlug[] = [];
  const comparison = comparisonFor(result);

  switch (result.status) {
    case "ok":
      heading = `Your suggested season: ${seasons[result.primary!].name}`;
      suggested = seasons[result.primary!].name;
      intro = quick
        ? `A preliminary result based on your ${answered} answers.`
        : "This is the season that best matches your answers.";
      shown = [result.primary!];
      break;
    case "tie":
      heading = `Your answers point equally to ${names(result.tied).join(" and ")}`;
      intro = distinguishingCharacteristic(result.tied[0], result.tied[1]).summary;
      shown = result.tied;
      break;
    case "no-clear-match":
      heading = "Your answers sit between several palettes";
      intro = "No single season stands out from your answers. These are the closest ones to explore.";
      shown = result.alternatives.map(({ season }) => season);
      break;
    case "needs-more-answers":
      heading = "We need a little more information";
      intro = `There isn't enough to suggest a season yet. We still need answers about: ${result.missing
        .map((dimension) => dimensionNames[dimension].toLowerCase())
        .join(", ")}.`;
      break;
  }

  const single = shown.length === 1;
  // The small label above the heading: the suggestion itself, or for other
  // quick results the preliminary disclosure.
  const preliminaryLabel = !suggested && quick;

  const characteristics =
    result.status !== "needs-more-answers" ? (
      <section aria-labelledby="characteristics-heading">
        <h2 id="characteristics-heading" className="text-2xl font-semibold text-stone-950">
          Your characteristics
        </h2>
        <div className="mt-4">
          <Characteristics result={result} />
        </div>
        <div className="mt-4">
          <Notes result={result} />
        </div>
      </section>
    ) : null;

  return (
    // On the page background: the season cards are the only card level. A
    // centred composition on desktop (DESIGN.md, "Page layouts": results);
    // stacked, left-aligned, on mobile.
    <div className="mx-auto max-w-5xl">
      <div className="lg:mx-auto lg:max-w-3xl lg:text-center">
        {preliminaryLabel ? (
          <p className="mb-1 text-sm font-semibold uppercase tracking-[0.14em] text-stone-600">Preliminary result</p>
        ) : null}
        <h1
          ref={headingRef}
          tabIndex={-1}
          className="scroll-mt-32 text-3xl font-semibold text-balance text-stone-950 outline-none sm:text-4xl"
        >
          {suggested ? (
            // A small label above the season, read as one heading:
            // "Your suggested season: Warm Spring".
            <>
              <span className="block text-sm font-semibold uppercase tracking-[0.14em] text-stone-600">
                Your suggested season<span className="sr-only">: </span>
              </span>
              <span className="mt-1 block text-4xl sm:text-5xl">{suggested}</span>
            </>
          ) : (
            heading
          )}
        </h1>
        <p className="mt-3 text-base leading-7 text-stone-600 sm:text-lg sm:leading-8">{intro}</p>
      </div>

      {quick && result.status !== "ok" ? (
        <div className="card mt-6 border-ink/30 bg-ink-soft lg:mx-auto lg:max-w-3xl">
          <p className="font-semibold text-stone-950">The full assessment can help.</p>
          <p className="mt-1 leading-7 text-stone-700">
            It keeps your answers and adds {fullExtraQuestions} more questions, mostly side-by-side color comparisons.
          </p>
          <button type="button" className="button-primary mt-4" onClick={onContinueToFull}>
            Continue to the full assessment
          </button>
        </div>
      ) : null}

      {single ? (
        // One season: its palette card beside the characteristics on desktop.
        <div className="mt-6 grid gap-8 lg:mt-10 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)] lg:gap-10">
          <div className="max-w-md">
            <SeasonCard slug={shown[0]} summary={summaries[shown[0]]} single shopLink={shopLink} />
          </div>
          {characteristics}
        </div>
      ) : (
        <>
          {shown.length > 0 ? (
            <div className={cn("mt-6 grid gap-3 sm:gap-5 md:grid-cols-2", shown.length > 2 && "lg:grid-cols-3")}>
              {shown.map((slug) => (
                <SeasonCard key={slug} slug={slug} summary={summaries[slug]} shopLink={shopLink} />
              ))}
            </div>
          ) : null}
          {characteristics ? <div className="mt-10">{characteristics}</div> : null}
        </>
      )}

      {comparison ? (
        <SeasonComparison
          // Remount when the result changes, so the selection starts fresh.
          key={`${comparison.first}:${comparison.options.map(({ season }) => season).join(",")}`}
          {...comparison}
          palettes={summaries}
          fromAssessment
        />
      ) : null}

      {quick && result.status === "ok" ? (
        <div className="card mt-10 bg-white">
          <p className="font-semibold text-stone-950">Want a more considered suggestion?</p>
          <p className="mt-1 leading-7 text-stone-600">
            The full assessment keeps your answers and adds {fullExtraQuestions} more questions.
          </p>
          {/* Secondary here: the palette guide above is the main next step. */}
          <button type="button" className="button-outline mt-4" onClick={onContinueToFull}>
            Continue to the full assessment
          </button>
        </div>
      ) : null}

      {newsletterLink ? (
        // A plain link: no season, answers or result travel with it, and the
        // quiz's exit handling makes it a full page load. People choose their
        // season themselves on the newsletter page.
        <div className="mt-10 rounded-3xl border border-stone-200 bg-white p-5" data-testid="result-newsletter">
          <p className="font-semibold text-stone-950">Colour notes for your season, by email</p>
          <p className="mt-1 leading-7 text-stone-600">
            Free and occasional. You choose your season on the next page; your answers here are not shared.
          </p>
          <a href="/newsletter" className="button-outline mt-4">
            Get the newsletter
          </a>
        </div>
      ) : null}

      <p className="mt-10 rounded-xl bg-stone-50 px-4 py-3 text-sm leading-7 text-stone-600">{ASSESSMENT_DISCLAIMER}</p>

      {/* Back is secondary; starting over (a reset) is a text button. */}
      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        <button
          type="button"
          onClick={onBack}
          className="min-h-12 rounded-full border border-stone-300 bg-white px-6 font-semibold text-stone-800 hover:border-stone-500"
        >
          Back to change answers
        </button>
        <button
          type="button"
          onClick={onStartOver}
          className="min-h-11 font-semibold text-stone-800 underline underline-offset-4 hover:text-ink"
        >
          Start over
        </button>
        <Link
          className="inline-flex min-h-11 items-center font-semibold text-stone-800 underline underline-offset-4 hover:text-ink"
          href={exitHref}
        >
          Browse all 12 seasons
        </Link>
      </div>
    </div>
  );
}
