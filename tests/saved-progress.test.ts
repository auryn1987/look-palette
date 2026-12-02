import { describe, expect, it } from "vitest";
import { comprehensiveQuestionIds, quickQuestionIds } from "@/lib/assessment";
import { readSavedProgress } from "@/components/season-quiz/saved-progress";

const quickPath = [...quickQuestionIds];
const fullCore = [...comprehensiveQuestionIds];

function saved(overrides: Record<string, unknown> = {}) {
  return JSON.stringify({
    version: 1,
    mode: "quick",
    answers: { hair_colour: "copper", eye_colour: "hazel" },
    path: quickPath.slice(0, 3),
    index: 2,
    ...overrides,
  });
}

describe("readSavedProgress", () => {
  it("reports nothing saved", () => {
    expect(readSavedProgress(null)).toEqual({ status: "none" });
  });

  it("accepts valid progress", () => {
    expect(readSavedProgress(saved())).toMatchObject({ status: "valid", progress: { mode: "quick", index: 2 } });
  });

  it("accepts a finished quick assessment continued into the full one", () => {
    const answers = Object.fromEntries(quickPath.map((id) => [id, "not_sure"]));
    expect(readSavedProgress(saved({ mode: "full", answers, path: fullCore.slice(0, 8), index: 7 })).status).toBe("valid");
  });

  it("accepts a result screen with follow-ups", () => {
    const path = [...fullCore, "followup_hue", "followup_chroma"];
    const answers = Object.fromEntries(path.map((id) => [id, "not_sure"]));
    expect(readSavedProgress(saved({ mode: "full", answers, path, index: path.length })).status).toBe("valid");
  });

  const invalid: [string, string][] = [
    ["malformed JSON", "{not json"],
    ["a non-object", "[1,2,3]"],
    ["an oversized value", saved({ padding: "x".repeat(20_000) })],
    ["an outdated version", saved({ version: 0 })],
    ["an unknown mode", saved({ mode: "expert" })],
    ["answers as an array", saved({ answers: ["copper"] })],
    ["answers as null", saved({ answers: null })],
    ["an unknown question id in answers", saved({ answers: { hair_colour: "copper", favourite_colour: "red" } })],
    ["an unknown option id", saved({ answers: { hair_colour: "purple" } })],
    ["a non-string option", saved({ answers: { hair_colour: 3 } })],
    ["an answer outside the path", saved({ answers: { hair_colour: "copper", contrast: "high" } })],
    ["an empty path", saved({ path: [], index: 0, answers: {} })],
    ["a path with an unknown id", saved({ path: ["hair_colour", "eye_colour", "made_up"] })],
    ["a path with duplicates", saved({ path: ["hair_colour", "eye_colour", "eye_colour"] })],
    ["a path out of order", saved({ path: ["eye_colour", "hair_colour", "skin_undertone"] })],
    ["a full-only question in quick mode", saved({ path: [...quickPath, "eye_pattern"], index: 7, answers: Object.fromEntries(quickPath.map((id) => [id, "not_sure"])) })],
    ["a follow-up before the core questions are done", saved({ mode: "full", path: ["hair_colour", "followup_hue"], index: 1, answers: { hair_colour: "copper" } })],
    ["too many follow-ups", saved({ mode: "full", path: [...fullCore, "followup_hue", "followup_value", "followup_chroma", "followup_contrast"], index: 14, answers: Object.fromEntries(fullCore.map((id) => [id, "not_sure"])) })],
    ["a negative index", saved({ index: -1 })],
    ["an index past the end", saved({ index: 4 })],
    ["a fractional index", saved({ index: 1.5 })],
    ["a string index", saved({ index: "2" })],
    ["an unanswered question before the index", saved({ answers: { hair_colour: "copper" }, index: 2 })],
  ];

  it.each(invalid)("rejects %s", (_label, raw) => {
    expect(readSavedProgress(raw)).toEqual({ status: "invalid" });
  });
});
