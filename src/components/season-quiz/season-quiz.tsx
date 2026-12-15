"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from "react";
import {
  assess,
  comparisons,
  comprehensiveQuestionIds,
  getQuestion,
  nextFollowUp,
  quickQuestionIds,
} from "@/lib/assessment";
import type { SeasonSlug } from "@/lib/seasons";
import { cn } from "@/lib/utils";
import { QuestionStep } from "./question-step";
import { ResultStep, type SeasonSummary } from "./result-step";
import {
  type SavedProgress,
  deleteSavedProgress,
  readSavedProgress,
  useSavedProgressRaw,
  writeSavedProgress,
} from "./saved-progress";

type Mode = "quick" | "full";

interface QuizState {
  mode: Mode | null;
  answers: Record<string, string>;
  /** Question ids in the order they were shown. */
  path: string[];
  /** Position in `path`; equal to path.length on the result screen. */
  index: number;
}

const emptyState: QuizState = { mode: null, answers: {}, path: [], index: 0 };

/** The question after everything in `path`, or null when it's time for the result. */
function nextQuestionId(mode: Mode, answers: Record<string, string>, path: string[]) {
  const core = mode === "quick" ? quickQuestionIds : comprehensiveQuestionIds;
  const unanswered = core.find((id) => !path.includes(id));
  if (unanswered) {
    return unanswered;
  }
  return mode === "full" ? nextFollowUp(answers) : null;
}

function start(mode: Mode, answers: Record<string, string> = {}, path: string[] = []): QuizState {
  const next = nextQuestionId(mode, answers, path);
  return next
    ? { mode, answers, path: [...path, next], index: path.length }
    : { mode, answers, path, index: path.length };
}

const exitHref = "/tools/seasonal-color-analysis#choose-your-season";

export function SeasonQuiz({
  header,
  summaries,
  newsletterLink = false,
  shopLink = false,
}: {
  /** The page header, shown until the quiz starts. */
  header?: ReactNode;
  summaries: Record<SeasonSlug, SeasonSummary>;
  newsletterLink?: boolean;
  /** Show "Shop {season} colors" on results (preview builds only until launch). */
  shopLink?: boolean;
}) {
  const searchParams = useSearchParams();
  const requestedMode = searchParams.get("mode");
  const [state, setState] = useState<QuizState>(() =>
    requestedMode === "quick" || requestedMode === "full" ? start(requestedMode) : emptyState,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [resumeDismissed, setResumeDismissed] = useState(false);
  // Display preference only: never saved, never part of the answers.
  const [describeColors, setDescribeColors] = useState(false);
  const headingRef = useRef<HTMLHeadingElement | null>(null);
  const savedRaw = useSavedProgressRaw();
  const savedState = readSavedProgress(savedRaw);
  const saved = savedState.status === "valid" ? savedState.progress : null;

  const onResult = state.mode !== null && state.index >= state.path.length;
  const currentId = state.mode !== null && !onResult ? state.path[state.index] : null;
  const question = currentId ? getQuestion(currentId) : undefined;
  const result = useMemo(() => (onResult ? assess(state.answers) : null), [onResult, state.answers]);

  // Write only while the user has opted in.
  useEffect(() => {
    if (saving && state.mode) {
      const progress: SavedProgress = { version: 1, mode: state.mode, answers: state.answers, path: state.path, index: state.index };
      writeSavedProgress(progress);
    }
  }, [saving, state]);

  // When the step changes (Continue, Back, start, result): bring the new
  // step into view below the sticky site header, then move focus to its
  // heading. Scrolling is explicit rather than left to focus(), which scrolls
  // differently in each browser; it only happens when the step's top isn't
  // already in view, and is instant for people who prefer reduced motion.
  const stepKey = `${state.mode}:${state.index}:${onResult}`;
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    const heading = headingRef.current;
    if (!heading) return;
    const step = heading.closest("form") ?? heading;
    const siteHeader = document.querySelector(".site-header");
    const header = siteHeader && getComputedStyle(siteHeader).position === "sticky"
      ? siteHeader.getBoundingClientRect().bottom
      : 0;
    const top = step.getBoundingClientRect().top;
    if (top < header || top > window.innerHeight * 0.5) {
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      window.scrollTo({ top: Math.max(0, top + window.scrollY - header - 12), behavior: reduceMotion ? "instant" : "smooth" });
    }
    heading.focus({ preventScroll: true });
  }, [stepKey]);

  function update(next: QuizState) {
    setError(false);
    setState(next);
  }

  function answer(optionId: string) {
    if (!currentId) return;
    setError(false);
    setState((current) => ({ ...current, answers: { ...current.answers, [currentId]: optionId } }));
  }

  function proceed() {
    if (!currentId || !state.mode) return;
    if (!state.answers[currentId]) {
      setError(true);
      return;
    }
    if (state.index + 1 < state.path.length) {
      update({ ...state, index: state.index + 1 });
      return;
    }
    const next = nextQuestionId(state.mode, state.answers, state.path);
    update(
      next
        ? { ...state, path: [...state.path, next], index: state.index + 1 }
        : { ...state, index: state.path.length },
    );
  }

  function back() {
    if (state.index === 0) {
      update({ ...state, mode: null });
      return;
    }
    update({ ...state, index: state.index - 1 });
  }

  function continueToFull() {
    update(start("full", state.answers, state.path));
  }

  function startOver() {
    if (saving) deleteSavedProgress();
    update(emptyState);
  }

  function toggleSaving(enabled: boolean) {
    setSaving(enabled);
    if (!enabled) deleteSavedProgress();
  }

  function resume(progress: SavedProgress) {
    setSaving(true);
    setResumeDismissed(true);
    update({
      mode: progress.mode,
      answers: progress.answers,
      path: progress.path,
      index: progress.index,
    });
  }

  function deleteSaved() {
    deleteSavedProgress();
    setSaving(false);
    setResumeDismissed(true);
  }

  const answeredInPath = state.path.slice(0, state.index + 1);
  const core = state.mode === "quick" ? quickQuestionIds : comprehensiveQuestionIds;
  const coreIndex = currentId ? core.indexOf(currentId) : -1;
  const followUpNumber = currentId && coreIndex === -1
    ? answeredInPath.filter((id) => !comprehensiveQuestionIds.includes(id)).length
    : 0;
  const progressLabel = coreIndex >= 0
    ? `Question ${coreIndex + 1} of ${core.length}`
    : `Extra question ${followUpNumber} (up to 3)`;

  const showResume = saved && !resumeDismissed && !saving;
  const showInvalid = savedState.status === "invalid" && !saving;

  const started = state.mode !== null;
  // Questions are a narrow, centred task; the result a centred 1024px
  // composition; the intro follows the page header's reading width.
  const taskColumn = question ? "measure-task mx-auto" : started ? "mx-auto max-w-5xl" : undefined;
  const exitLink = (
    <Link
      className="inline-flex min-h-11 items-center text-sm font-semibold text-ink underline-offset-4 hover:underline"
      href={exitHref}
    >
      I already know my season
    </Link>
  );

  return (
    // Masked from session-recording analytics on production (Microsoft Clarity).
    <div data-clarity-mask="True">
      {/* Before the quiz starts: the standard page header. Once it starts: a
          compact one, so the question is what fills the screen. */}
      {/* Intro: the page header. Questions: a compact header. Result: no
          header; the result heading is the page's H1, and the way to all
          seasons sits with the result's actions. */}
      {!started ? (
        header
      ) : question ? (
        <header className="shell pt-3 sm:pt-4" data-variant="compact">
          <div className={cn("flex flex-wrap items-center justify-between gap-x-4", taskColumn)}>
            <h1 className="text-lg font-semibold text-stone-950 sm:text-xl">Find your season</h1>
            {exitLink}
          </div>
        </header>
      ) : null}

      <div className={cn("shell space-y-5", started ? (question ? "pt-2" : "pt-6 lg:pt-10") + " pb-10 sm:pb-12 lg:pb-16" : "pt-6 pb-10 sm:pt-8 sm:pb-16")}>
        {showResume ? (
          <div role="region" aria-label="Saved progress" className={cn("card border-ink/30 bg-ink-soft", taskColumn ?? "measure")}>
            <p className="font-semibold text-stone-950">You have saved answers on this device.</p>
            <div className="mt-3 flex flex-col gap-3 sm:flex-row">
              <button type="button" className="button-primary" onClick={() => resume(saved)}>
                Resume saved progress
              </button>
              <button
                type="button"
                className="rounded-full border border-stone-300 bg-white px-6 py-3 font-semibold text-stone-800"
                onClick={deleteSaved}
              >
                Delete saved answers
              </button>
            </div>
          </div>
        ) : null}

        {showInvalid ? (
          <div role="region" aria-label="Saved progress" className={cn("card bg-white", taskColumn ?? "measure")}>
            <p className="font-semibold text-stone-950">
              Saved progress on this device couldn&apos;t be restored, so it has been ignored.
            </p>
            <button
              type="button"
              className="mt-3 rounded-full border border-stone-300 bg-white px-6 py-3 font-semibold text-stone-800"
              onClick={deleteSaved}
            >
              Delete saved answers
            </button>
          </div>
        ) : null}

        {state.mode === null ? (
          <Intro headingRef={headingRef} onStart={(mode) => update(start(mode, state.answers))} />
        ) : question ? (
          <QuestionStep
            key={question.id}
            question={question}
            answer={state.answers[question.id]}
            progressLabel={progressLabel}
            comparisonNumber={
              comparisons[question.id]
                ? state.path.slice(0, state.index + 1).filter((id) => comparisons[id]).length
                : null
            }
            progress={coreIndex >= 0 ? { value: coreIndex + 1, max: core.length } : null}
            error={error}
            headingRef={headingRef}
            onAnswer={answer}
            onContinue={proceed}
            onBack={back}
            continueLabel="Continue"
            describeColors={describeColors}
            onDescribeColorsChange={setDescribeColors}
          />
        ) : result ? (
          <ResultStep
            result={result}
            mode={state.mode}
            summaries={summaries}
            headingRef={headingRef}
            onContinueToFull={continueToFull}
            onBack={back}
            onStartOver={startOver}
            exitHref={exitHref}
            answered={state.path.length}
            newsletterLink={newsletterLink}
            shopLink={shopLink}
          />
        ) : null}

        {/* Settings and the way out sit after the step, so the question (or
            the start buttons) come first on a phone. */}
        <div
          className={cn(
            "flex flex-wrap items-center gap-x-6 gap-y-1 border-t border-line pt-3",
            taskColumn ?? "measure",
          )}
        >
          {started ? null : exitLink}
          <label className="inline-flex min-h-11 cursor-pointer items-center gap-3 text-sm text-stone-700">
            <input
              type="checkbox"
              checked={saving}
              onChange={(event) => toggleSaving(event.target.checked)}
              className="h-5 w-5 accent-ink"
            />
            Save progress on this device
          </label>
          {saving ? (
            <p className="w-full text-sm text-stone-600">
              Your answers are saved in this browser only.{" "}
              <button
                type="button"
                className="inline-flex min-h-11 items-center font-semibold text-ink underline"
                onClick={() => toggleSaving(false)}
              >
                Delete saved answers
              </button>
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function Intro({
  headingRef,
  onStart,
}: {
  headingRef: RefObject<HTMLHeadingElement | null>;
  onStart: (mode: Mode) => void;
}) {
  const choice =
    "flex min-h-14 w-full flex-col items-start justify-center rounded-[1.25rem] border-2 px-4 py-3 text-left transition focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-ink sm:px-5";

  return (
    <section aria-labelledby="quiz-intro-heading" className="measure">
      <h2
        id="quiz-intro-heading"
        ref={headingRef}
        tabIndex={-1}
        className="scroll-mt-32 text-2xl font-semibold text-stone-950 outline-none sm:text-3xl"
      >
        Before you start
      </h2>
      <ul className="mt-3 list-disc space-y-1.5 pl-5 leading-7 text-stone-700">
        <li>Check your natural coloring in daylight, without makeup if possible.</li>
        <li>Compare fabrics near your face. Screen colors are approximate.</li>
        <li>Choose &ldquo;Not sure&rdquo; whenever you can&apos;t tell.</li>
        <li>Answers stay in your browser. No uploads, account or email needed.</li>
      </ul>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <button
          type="button"
          onClick={() => onStart("quick")}
          className={cn(choice, "border-ink bg-ink text-white hover:opacity-92")}
          data-audit="assessment-start"
        >
          <span className="block text-lg font-semibold">Quick assessment</span>
          <span className="block text-sm text-white/85">7 questions for a preliminary suggestion.</span>
        </button>
        <button
          type="button"
          onClick={() => onStart("full")}
          className={cn(choice, "border-stone-300 bg-white text-stone-950 hover:border-ink")}
        >
          <span className="block text-lg font-semibold">Full assessment</span>
          <span className="block text-sm text-stone-600">14 questions, plus up to 3 extra comparisons if needed.</span>
        </button>
      </div>
    </section>
  );
}
