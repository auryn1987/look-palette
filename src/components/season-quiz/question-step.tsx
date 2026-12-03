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
  /** Whether swatch descriptions are shown on screen (kept across questions by the parent). */
  describeColors: boolean;
  onDescribeColorsChange: (value: boolean) => void;
}

function SwatchRow({ swatches, size = "md" }: { swatches: readonly Swatch[]; size?: "md" | "lg" }) {
  return (
    <span className="flex overflow-hidden rounded-2xl border border-black/10" aria-hidden="true">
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

function OptionCard({
  question,
  option,
  checked,
  label,
  swatches,
  description,
  showDescription,
  large,
  onAnswer,
}: {
  question: Question;
  option: AnswerOption;
  checked: boolean;
  label: string;
  swatches?: readonly Swatch[];
  description?: string;
  showDescription?: boolean;
  large?: boolean;
  onAnswer: (optionId: string) => void;
}) {
  const id = `${question.id}-${option.id}`;

  return (
    <label htmlFor={id} className="relative block cursor-pointer">
      <input
        id={id}
        type="radio"
        name={question.id}
        value={option.id}
        checked={checked}
        onChange={() => onAnswer(option.id)}
        className="peer sr-only"
      />
      <span
        className={cn(
          "flex h-full flex-col gap-3 rounded-3xl border-2 bg-white p-4 transition",
          "peer-focus-visible:outline-3 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-brand",
          checked ? "border-brand bg-brand-soft" : "border-stone-200 hover:border-stone-400",
        )}
      >
        {swatches ? <SwatchRow swatches={swatches} size={large ? "lg" : "md"} /> : null}
        <span className="flex items-start justify-between gap-3">
          <span>
            <span className="block text-sm font-semibold text-stone-900 sm:text-base">{label}</span>
            {description ? <SwatchDescription text={description} visible={Boolean(showDescription)} /> : null}
          </span>
          <span
            aria-hidden="true"
            className={cn(
              "mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border-2",
              checked ? "border-brand bg-brand" : "border-stone-400 bg-white",
            )}
          >
            {checked ? <span className="h-2 w-2 rounded-full bg-white" /> : null}
          </span>
        </span>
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
    <form onSubmit={submit} noValidate className="surface rounded-4xl p-5 sm:p-8">
      <div className="mb-6">
        <div className="mb-2 flex justify-between text-sm font-medium text-stone-600">
          <span>{progressLabel}</span>
        </div>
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
              className="h-2 rounded-full bg-brand transition-all"
              style={{ width: `${(progress.value / progress.max) * 100}%` }}
            />
          </div>
        ) : null}
      </div>

      <fieldset aria-describedby={cn(question.help && helpId, error && errorId) || undefined}>
        <legend className="w-full">
          <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-32 text-2xl font-semibold text-stone-950 outline-none sm:text-3xl">
            {question.text}
          </h2>
        </legend>
        {question.help ? (
          <p id={helpId} className="mt-3 max-w-3xl leading-7 text-stone-600">
            {question.help}
          </p>
        ) : null}

        {hasSwatches ? (
          <button
            type="button"
            aria-pressed={describeColors}
            onClick={() => onDescribeColorsChange(!describeColors)}
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-full border border-stone-500 bg-white px-4 text-sm font-semibold text-stone-800 hover:border-stone-700 aria-pressed:border-ink aria-pressed:bg-ink aria-pressed:text-white"
          >
            <span aria-hidden="true">{describeColors ? "✓" : "+"}</span>
            Describe colors in words
          </button>
        ) : null}

        {questionSwatches[question.id] ? (
          <div className="mt-5 max-w-md">
            <SwatchRow swatches={questionSwatches[question.id]} size="lg" />
            <p className={describeColors ? "mt-2 text-sm leading-6 text-stone-700" : "sr-only"}>
              Example colors: {swatchText(questionSwatches[question.id])}
            </p>
          </div>
        ) : null}

        <div className={cn("mt-6 grid gap-3", comparison ? "sm:grid-cols-2" : "grid-cols-2 lg:grid-cols-3")}>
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
              large={Boolean(comparison)}
              onAnswer={onAnswer}
            />
          ))}
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          {secondaryOptions.map((option) => (
            <OptionCard
              key={option.id}
              question={question}
              option={option}
              checked={answer === option.id}
              label={option.label}
              onAnswer={onAnswer}
            />
          ))}
        </div>
        {comparison ? (
          <p className="mt-4 text-sm text-stone-500">Colors on screens are approximate; fabric in daylight is more reliable.</p>
        ) : null}
      </fieldset>

      {error ? (
        <p id={errorId} role="alert" className="mt-6 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          Choose an answer to continue. If you&apos;re unsure, choose &ldquo;Not sure&rdquo;.
        </p>
      ) : null}

      <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between">
        <button
          type="button"
          onClick={onBack}
          className="rounded-full border border-stone-300 bg-white px-6 py-3 font-semibold text-stone-800 transition hover:border-stone-500"
        >
          Back
        </button>
        <button type="submit" className="button-primary">
          {continueLabel}
        </button>
      </div>
    </form>
  );
}
