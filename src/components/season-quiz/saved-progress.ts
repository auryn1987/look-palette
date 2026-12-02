"use client";

import { useSyncExternalStore } from "react";
import {
  MAX_FOLLOW_UPS,
  comprehensiveQuestionIds,
  followUpQuestionIds,
  getQuestion,
  quickQuestionIds,
} from "@/lib/assessment";

/**
 * Optional "Save progress on this device". Nothing is written unless the
 * user turns saving on; turning it off or choosing "Delete saved answers"
 * removes the key. Answers never leave the browser.
 */
export const STORAGE_KEY = "look-palette:assessment";

export interface SavedProgress {
  version: 1;
  mode: "quick" | "full";
  answers: Record<string, string>;
  path: string[];
  index: number;
}

const changeEvent = "look-palette:assessment-storage";

function read(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(changeEvent, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(changeEvent, onChange);
  };
}

/** The raw saved value, or null. Always null during server rendering. */
export function useSavedProgressRaw() {
  return useSyncExternalStore(subscribe, read, () => null);
}

/** Saved values larger than this are treated as invalid. */
const MAX_SAVED_LENGTH = 10_000;

export type SavedProgressState =
  | { status: "none" }
  | { status: "invalid" }
  | { status: "valid"; progress: SavedProgress };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/**
 * Validates saved progress strictly. Anything malformed, outdated or edited
 * by hand is reported as "invalid" so the quiz can ignore it and offer to
 * delete it, rather than resuming into a broken state.
 */
export function readSavedProgress(raw: string | null): SavedProgressState {
  if (raw === null) {
    return { status: "none" };
  }
  if (raw.length > MAX_SAVED_LENGTH) {
    return { status: "invalid" };
  }

  let value: unknown;
  try {
    value = JSON.parse(raw);
  } catch {
    return { status: "invalid" };
  }
  if (!isPlainObject(value) || value.version !== 1) {
    return { status: "invalid" };
  }

  const { mode, answers, path, index } = value;
  if (mode !== "quick" && mode !== "full") {
    return { status: "invalid" };
  }
  if (!isPlainObject(answers) || !Array.isArray(path) || path.length === 0) {
    return { status: "invalid" };
  }
  if (!path.every((id): id is string => typeof id === "string") || new Set(path).size !== path.length) {
    return { status: "invalid" };
  }
  if (typeof index !== "number" || !Number.isInteger(index) || index < 0 || index > path.length) {
    return { status: "invalid" };
  }

  // The path must follow the question order: core questions first, in order,
  // then (full mode only) at most MAX_FOLLOW_UPS follow-ups.
  const core = mode === "quick" ? quickQuestionIds : comprehensiveQuestionIds;
  const corePart = path.slice(0, Math.min(path.length, core.length));
  const followUps = path.slice(core.length);
  if (corePart.some((id, position) => id !== core[position])) {
    return { status: "invalid" };
  }
  if (
    followUps.length > 0 &&
    (mode === "quick" ||
      followUps.length > MAX_FOLLOW_UPS ||
      followUps.some((id) => !followUpQuestionIds.includes(id)))
  ) {
    return { status: "invalid" };
  }

  // Every answer must belong to a question in the path and be a real option.
  for (const [questionId, optionId] of Object.entries(answers)) {
    const question = getQuestion(questionId);
    if (
      !question ||
      !path.includes(questionId) ||
      typeof optionId !== "string" ||
      !question.options.some((option) => option.id === optionId)
    ) {
      return { status: "invalid" };
    }
  }

  // Everything before the saved position must have been answered.
  if (path.slice(0, index).some((id) => answers[id] === undefined)) {
    return { status: "invalid" };
  }

  return {
    status: "valid",
    progress: { version: 1, mode, answers: answers as Record<string, string>, path, index },
  };
}

export function writeSavedProgress(progress: SavedProgress) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(progress));
    window.dispatchEvent(new Event(changeEvent));
  } catch {
    // Storage can be unavailable (private mode, quota); saving is optional.
  }
}

export function deleteSavedProgress() {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    window.dispatchEvent(new Event(changeEvent));
  } catch {
    // Nothing to delete.
  }
}
