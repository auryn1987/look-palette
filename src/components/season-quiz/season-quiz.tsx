"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { type RefObject, useEffect, useMemo, useRef, useState } from "react";
import {
  assess,
  comprehensiveQuestionIds,
  getQuestion,
  nextFollowUp,
  quickQuestionIds,
} from "@/lib/assessment";
import type { SeasonSlug } from "@/lib/seasons";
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
  summaries,
  newsletterLink = false,
}: {
  summaries: Record<SeasonSlug, SeasonSummary>;
  newsletterLink?: boolean;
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

  // Move focus to the new heading whenever the step changes.
  const stepKey = `${state.mode}:${state.index}:${onResult}`;
  const firstRender = useRef(true);
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    headingRef.current?.focus();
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

  return (
    // Masked from session-recording analytics on production (Microsoft Clarity).
    <div className="space-y-6" data-clarity-mask="True">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <Link className="font-semibold text-ink underline-offset-4 hover:underline" href={exitHref}>
          I already know my season
        </Link>
        <label className="inline-flex cursor-pointer items-center gap-3 text-sm text-stone-700">
          <input
            type="checkbox"
            checked={saving}
            onChange={(event) => toggleSaving(event.target.checked)}
            className="h-5 w-5 accent-ink"
          />
          Save progress on this device
        </label>
      </div>

      {showResume ? (
        <div role="region" aria-label="Saved progress" className="rounded-3xl border border-ink/30 bg-ink-soft p-5">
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
        <div role="region" aria-label="Saved progress" className="rounded-3xl border border-stone-300 bg-white p-5">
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

      {saving ? (
        <p className="text-sm text-stone-600">
          Your answers are saved in this browser only.{" "}
          <button type="button" className="font-semibold text-ink underline" onClick={() => toggleSaving(false)}>
            Delete saved answers
          </button>
        </p>
      ) : null}

      {state.mode === null ? (
        <Intro headingRef={headingRef} onStart={(mode) => update(start(mode, state.answers))} />
      ) : question ? (
        <QuestionStep
          key={question.id}
          question={question}
          answer={state.answers[question.id]}
          progressLabel={progressLabel}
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
          newsletterLink={newsletterLink}
        />
      ) : null}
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
  return (
    <div className="surface rounded-4xl p-5 sm:p-8">
      <h2 ref={headingRef} tabIndex={-1} className="scroll-mt-32 text-3xl font-semibold text-stone-950 outline-none">
        Before you start
      </h2>
      <ul className="mt-4 max-w-3xl list-disc space-y-2 pl-5 leading-7 text-stone-700">
        <li>Use natural daylight if you can, and look at your skin without makeup.</li>
        <li>Answer about your natural coloring. Choose &ldquo;Not sure&rdquo; whenever you can&apos;t tell.</li>
        <li>
          Some questions compare two color sets. Fabric held near your face in daylight works best. Colors on a
          screen are approximate, so treat on-screen comparisons as a rough guide.
        </li>
        <li>Your answers stay in your browser. Nothing is uploaded and no account or email is needed.</li>
      </ul>
      <div className="mt-8 grid gap-4 md:grid-cols-2">
        <button
          type="button"
          onClick={() => onStart("quick")}
          className="rounded-3xl border-2 border-stone-200 bg-white p-5 text-left transition hover:border-ink focus-visible:outline-3 focus-visible:outline-ink"
        >
          <span className="block text-xl font-semibold text-stone-950">Quick assessment</span>
          <span className="mt-1 block text-stone-600">7 questions for a preliminary suggestion.</span>
        </button>
        <button
          type="button"
          onClick={() => onStart("full")}
          className="rounded-3xl border-2 border-stone-200 bg-white p-5 text-left transition hover:border-ink focus-visible:outline-3 focus-visible:outline-ink"
        >
          <span className="block text-xl font-semibold text-stone-950">Full assessment</span>
          <span className="mt-1 block text-stone-600">14 questions, plus up to 3 extra comparisons if needed.</span>
        </button>
      </div>
    </div>
  );
}
