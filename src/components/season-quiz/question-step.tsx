"use client";

import type { FormEvent, RefObject } from "react";
import {
  type AnswerOption,
  NOT_SURE,
  type Question,
  type Swatch,
  comparisons,
  optionSwatches,
  questionSwatches,
} from "@/lib/assessment";
import { describeColor } from "@/lib/color-description";
import { cn } from "@/lib/utils";
import { questionContext } from "./copy";

interface QuestionStepProps {
  question: Question;
  answer: string | undefined;
  progressLabel: string;
  progress: { value: number; max: number } | null;
  error: boolean;
  headingRef: RefObject<HTMLHeadingElement | null>;
  onAnswer: (optionId: string) => void;
  onContinue: () => void;
  onBack: () => void;
  continueLabel: string;
  /** For Set A / Set B questions: which comparison this is, so consecutive ones look distinct. */
  comparisonNumber?: number | null;
  /** Whether swatch descriptions are shown on screen (kept across questions by the parent). */
  describeColors: boolean;
  onDescribeColorsChange: (value: boolean) => void;
}

function SwatchRow({ swatches, size = "md" }: { swatches: readonly Swatch[]; size?: "md" | "lg" }) {
  return (
    <span className="flex overflow-hidden rounded-lg border border-black/10" aria-hidden="true">
      {swatches.map((swatch, index) => (
        <span
          key={`${swatch.hex}-${index}`}
          className={cn("block flex-1", size === "lg" ? "h-24 sm:h-32" : "h-12")}
          style={{ backgroundColor: swatch.hex }}
        />
      ))}
    </span>
  );
}

/**
 * Plain-language text for a row of swatches, e.g. "Coral: light orange-red;
 * Camel: light brown". A name that only repeats the option label is left out.
 */
function swatchText(swatches: readonly Swatch[], label?: string) {
  return swatches
    .map((swatch) =>
      swatch.name === label ? describeColor(swatch.hex) : `${swatch.name}: ${describeColor(swatch.hex)}`,
    )
    .join("; ");
}

/** Swatch descriptions: always available to screen readers, shown on screen when asked for. */
function SwatchDescription({ text, visible }: { text: string; visible: boolean }) {
  return (
    <>
      <span className="sr-only">: </span>
      <span className={visible ? "mt-1 block text-sm leading-6 text-stone-700" : "sr-only"}>{text}</span>
    </>
  );
}

function RadioMark({ checked }: { checked: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
        checked ? "border-ink bg-ink" : "border-stone-400 bg-white",
      )}
    >
      {checked ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
    </span>
  );
}

/**
 * One answer. `row` (most questions): a compact full-width row at least 56px
 * tall with a small swatch, the label and the radio mark. `card` (Set A / Set
 * B comparisons): large swatches, because the comparison needs the colour
 * area (DESIGN.md, "Exceptions"). Swatch colours are shown exactly as given.
 */
function OptionCard({
  question,
  option,
  checked,
  label,
  swatches,
  description,
  showDescription,
  variant,
  onAnswer,
}: {
  question: Question;
  option: AnswerOption;
  checked: boolean;
  label: string;
  swatches?: readonly Swatch[];
  description?: string;
  showDescription?: boolean;
  variant: "row" | "card";
  onAnswer: (optionId: string) => void;
}) {
  const id = `${question.id}-${option.id}`;
  const text = (
    <span className="min-w-0 flex-1">
      <span className="block font-semibold text-stone-900">{label}</span>
      {description ? <SwatchDescription text={description} visible={Boolean(showDescription)} /> : null}
    </span>
  );

  return (
    <label htmlFor={id} className="relative block cursor-pointer">
      <input
        id={id}
        type="radio"
        name={question.id}
        value={option.id}
        checked={checked}
        onChange={() => onAnswer(option.id)}
        // Safari neither scrolls a radio into view nor treats it as
        // :focus-visible when the arrow keys move focus to it. The form
        // records keyboard use (data-keyboard), which drives the focus ring
        // and this scroll (scroll-padding keeps it clear of sticky bars).
        onFocus={(event) => {
          if (event.currentTarget.form?.dataset.keyboard !== undefined) {
            event.currentTarget.scrollIntoView({ block: "nearest" });
          }
        }}
        // Invisible but covering the whole answer, so when keyboard focus
        // scrolls it into view the whole row is shown, clear of the sticky
        // Back / Continue bar.
        className="peer absolute inset-0 z-10 m-0 h-full w-full cursor-pointer appearance-none opacity-0"
      />
      <span
        className={cn(
          "flex h-full rounded-xl border-2 transition",
          "peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink",
          "group-data-keyboard/form:peer-focus:outline-3 group-data-keyboard/form:peer-focus:outline-offset-2 group-data-keyboard/form:peer-focus:outline-ink",
          checked ? "border-ink bg-ink-soft" : "border-stone-200 bg-white hover:border-stone-400",
          variant === "row" ? "min-h-14 items-center gap-3 px-3 py-2 max-[19rem]:gap-1 max-[19rem]:px-1" : "flex-col gap-3 p-3 max-[19rem]:p-1 sm:p-4",
        )}
      >
        {variant === "row" ? (
          <>
            {swatches ? (
              <span className="flex h-8 w-12 shrink-0 max-[19rem]:w-6 overflow-hidden rounded-lg border border-black/10" aria-hidden="true">
                {swatches.map((swatch, index) => (
                  <span key={`${swatch.hex}-${index}`} className="block flex-1" style={{ backgroundColor: swatch.hex }} />
                ))}
              </span>
            ) : null}
            {text}
            <RadioMark checked={checked} />
          </>
        ) : (
          <>
            {swatches ? <SwatchRow swatches={swatches} size="lg" /> : null}
            <span className="flex items-start justify-between gap-3 max-[19rem]:flex-col">
              {text}
              <RadioMark checked={checked} />
            </span>
          </>
        )}
      </span>
    </label>
  );
}

export function QuestionStep({
  question,
  answer,
  progressLabel,
  progress,
  error,
  headingRef,
  onAnswer,
  onContinue,
  onBack,
  continueLabel,
  describeColors,
  onDescribeColorsChange,
  comparisonNumber = null,
}: QuestionStepProps) {
  const comparison = comparisons[question.id];
  const swatchesFor = optionSwatches[question.id] ?? {};
  const helpId = `${question.id}-help`;
  const errorId = `${question.id}-error`;

  function submit(event: FormEvent) {
    event.preventDefault();
    onContinue();
  }

  // Comparisons show the two sides as neutral "Set A" / "Set B" so neither
  // the label nor the position hints at an answer. Every swatch has a
  // plain-language description: always available to screen readers, and on
  // screen when the visitor asks for it.
  const primaryOptions: { option: AnswerOption; label: string; description?: string }[] = comparison
    ? (["a", "b"] as const).map((side) => {
        const option = question.options.find((candidate) => candidate.id === comparison[side])!;
        return {
          option,
          label: side === "a" ? "Set A" : "Set B",
          description: swatchText(swatchesFor[option.id] ?? []),
        };
      })
    : question.options
        .filter((option) => option.id !== NOT_SURE)
        .map((option) => ({
          option,
          label: option.label,
          description: swatchesFor[option.id] ? swatchText(swatchesFor[option.id], option.label) : undefined,
        }));
  const hasSwatches = Boolean(questionSwatches[question.id]) || primaryOptions.some(({ description }) => description);
  const secondaryOptions = question.options.filter(
    (option) => option.id === NOT_SURE || (comparison && option.id === "no_difference"),
  );

  return (
    <form
      onSubmit={submit}
      noValidate
      className="group/form measure-task mx-auto"
      // Keyboard or pointer, for the answers' focus ring and scrolling.
      onKeyDown={(event) => {
        event.currentTarget.dataset.keyboard = "";
      }}
      onPointerDown={(event) => {
        delete event.currentTarget.dataset.keyboard;
      }}
    >
      <div className="mb-4">
        <p className="mb-2 text-sm font-medium text-stone-600">{progressLabel}</p>
        {progress ? (
          <div
            role="progressbar"
            aria-label="Assessment progress"
            aria-valuemin={0}
            aria-valuemax={progress.max}
            aria-valuenow={progress.value}
            className="h-2 rounded-full bg-stone-200"
          >
            <div
              className="h-2 rounded-full bg-ink transition-all"
              style={{ width: `${(progress.value / progress.max) * 100}%` }}
            />
          </div>
        ) : null}
      </div>

      <fieldset className="min-w-0" aria-describedby={cn(question.help && helpId, error && errorId) || undefined}>
        <legend className="w-full">
          {comparisonNumber ? (
            <span className="mb-1 block text-sm font-semibold uppercase tracking-[0.14em] text-stone-600">
              Color comparison {comparisonNumber}
            </span>
          ) : null}
          <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-32 text-2xl font-semibold text-stone-950 outline-none">
            {question.text}
          </h2>
        </legend>
        {question.help || questionContext[question.id] ? (
          <p id={helpId} className="mt-2 leading-7 text-stone-600">
            {questionContext[question.id] ? `${questionContext[question.id]} ` : null}
            {question.help}
          </p>
        ) : null}

        {hasSwatches ? (
          <button
            type="button"
            aria-pressed={describeColors}
            onClick={() => onDescribeColorsChange(!describeColors)}
            className="mt-3 inline-flex max-w-full min-h-11 items-center gap-2 rounded-full border border-stone-500 bg-white px-4 text-sm font-semibold text-stone-800 hover:border-stone-700 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
          >
            <span aria-hidden="true">{describeColors ? "✓" : "+"}</span>
            Describe colors in words
          </button>
        ) : null}

        {questionSwatches[question.id] ? (
          <div className="mt-4">
            <SwatchRow swatches={questionSwatches[question.id]} size="lg" />
            <p className={describeColors ? "mt-2 text-sm leading-6 text-stone-700" : "sr-only"}>
              Example colors: {swatchText(questionSwatches[question.id])}
            </p>
          </div>
        ) : null}

        {/* Set A and Set B stay side by side, even on a phone, so they can be compared. */}
        <div className={cn("mt-4 grid", comparison ? "grid-cols-2 gap-3" : "gap-2 sm:grid-cols-2")}>
          {primaryOptions.map(({ option, label, description }) => (
            <OptionCard
              key={option.id}
              question={question}
              option={option}
              checked={answer === option.id}
              label={label}
              description={description}
              showDescription={describeColors}
              swatches={swatchesFor[option.id]}
              variant={comparison ? "card" : "row"}
              onAnswer={onAnswer}
            />
          ))}
        </div>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {secondaryOptions.map((option) => (
            <OptionCard
              key={option.id}
              question={question}
              option={option}
              checked={answer === option.id}
              label={option.label}
              variant="row"
              onAnswer={onAnswer}
            />
          ))}
        </div>
        {comparison ? (
          <p className="mt-3 text-sm text-stone-600">Colors on screens are approximate; fabric in daylight is more reliable.</p>
        ) : null}
      </fieldset>



      {/* Sticky at the bottom of the screen on phones (globals.css). */}
      <div className="quiz-actions">
        {/* Inside the bar, so it shows right above Continue even when the bar
            is sticky on a phone (staging QA: it used to appear below the
            answers, behind the bar). */}
        {error ? (
          <p
            id={errorId}
            role="alert"
            className="w-full rounded-xl border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
          >
            Choose an answer to continue. If you&apos;re unsure, choose &ldquo;Not sure&rdquo;.
          </p>
        ) : null}
        <button
          type="button"
          onClick={onBack}
          className="min-h-12 rounded-full border border-stone-300 bg-white px-5 font-semibold text-stone-800 transition hover:border-stone-500 sm:px-6"
        >
          Back
        </button>
        <button type="submit" className="button-primary min-h-12 flex-1 sm:ml-auto sm:flex-none sm:px-8">
          {continueLabel}
        </button>
      </div>
    </form>
  );
}
