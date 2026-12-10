import type { Page } from "@playwright/test";
import { ASSESSMENT_DISCLAIMER } from "@/components/season-quiz/copy";
import { type Answers, NOT_SURE } from "@/lib/assessment";
import { expect } from "./test";

/** Answers the current question by clicking its visible option card. */
export async function choose(page: Page, questionId: string, optionId: string) {
  await page.locator(`label[for="${questionId}-${optionId}"]`).click();
}

/**
 * The current question's id, or null once the result is showing. Waits for
 * one or the other to be on screen: the quiz renders nothing interactive
 * until it has hydrated and checked the document is tracker-free, so "no
 * radio buttons yet" must not be mistaken for "the result has appeared"
 * (that caused intermittent CI failures on slower runners).
 */
export async function currentQuestionId(page: Page) {
  const radio = page.locator('form[novalidate] input[type="radio"]').first();
  const result = page.getByText(ASSESSMENT_DISCLAIMER, { exact: true });
  await expect(radio.or(result).first()).toBeAttached();
  if (await result.isVisible()) return null;
  return radio.getAttribute("name");
}

/**
 * Answers questions from `answers` until the result appears. Questions not in
 * `answers` (e.g. adaptive follow-ups) get "Not sure".
 */
export async function answerUntilResult(page: Page, answers: Answers) {
  for (let step = 0; step < 25; step++) {
    const id = await currentQuestionId(page);
    if (!id) return;
    await choose(page, id, answers[id] ?? NOT_SURE);
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.locator(`input[name="${id}"]`).first()).toHaveCount(0);
  }
  throw new Error("Result never appeared");
}

/** The result's heading: the page's H1 once the result shows (T14.1). */
export async function resultHeading(page: Page) {
  return page.getByRole("heading", { level: 1 });
}
