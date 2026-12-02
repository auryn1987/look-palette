import type { Page } from "@playwright/test";
import { type Answers, NOT_SURE } from "@/lib/assessment";
import { expect } from "./test";

/** Answers the current question by clicking its visible option card. */
export async function choose(page: Page, questionId: string, optionId: string) {
  await page.locator(`label[for="${questionId}-${optionId}"]`).click();
}

export async function currentQuestionId(page: Page) {
  const radio = page.locator('form[novalidate] input[type="radio"]').first();
  if ((await radio.count()) === 0) return null;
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

export async function resultHeading(page: Page) {
  return page.getByRole("heading", { level: 2 }).first();
}
