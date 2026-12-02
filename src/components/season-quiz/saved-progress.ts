"use client";

import { useSyncExternalStore } from "react";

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

export function parseSavedProgress(raw: string | null): SavedProgress | null {
  if (!raw) {
    return null;
  }
  try {
    const value = JSON.parse(raw) as SavedProgress;
    const valid =
      value.version === 1 &&
      (value.mode === "quick" || value.mode === "full") &&
      typeof value.answers === "object" &&
      Array.isArray(value.path) &&
      Number.isInteger(value.index);
    return valid ? value : null;
  } catch {
    return null;
  }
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
