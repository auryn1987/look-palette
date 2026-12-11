import AxeBuilder from "@axe-core/playwright";
import { NOT_SURE, assess, quickQuestionIds } from "@/lib/assessment";
import { seasons } from "@/lib/seasons";
import { canonical, comprehensive, quick } from "../tests/assessment/fixtures";
import { answerUntilResult, choose, resultHeading } from "./quiz";
import { expect, paletteSlugs, tabKey, test } from "./test";

const landing = "/tools/seasonal-color-analysis";
const quiz = "/tools/seasonal-color-analysis/quiz";
const storageKey = "look-palette:assessment";

test.describe("landing page", () => {
  test("offers both pathways and no photo workflow", async ({ page }) => {
    await page.goto(landing);

    await expect(page.getByRole("heading", { level: 1, name: "Find your seasonal color palette" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Choose my season" }).first()).toBeVisible();
    await expect(page.getByRole("link", { name: "Quick: 7 questions" })).toHaveAttribute("href", `${quiz}?mode=quick`);
    await expect(page.getByRole("link", { name: "Full: 14 questions" })).toHaveAttribute("href", `${quiz}?mode=full`);
    await expect(page.locator("main")).not.toContainText(/upload (a |your )?photo|add your photos|selfie/i);
    await expect(page.locator("main input[type=file]")).toHaveCount(0);
    await expect(page.locator("#early-access")).toBeAttached();
    await expect(page.locator("main")).toContainText("This is an educational self-assessment, not a definitive color analysis.");
  });

  // T14: the start buttons appear once, in the pathway cards straight after
  // the header (the header no longer repeats them).
  test("both pathways start on the first screen, including on mobile", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(landing);
    const pathways = page.getByRole("region", { name: "Choose how to start" });

    await expect(page.locator("main").getByRole("link", { name: "Choose my season" })).toHaveCount(1);
    await expect(pathways.getByRole("link", { name: "Quick: 7 questions" })).toBeInViewport();
    await expect(pathways.getByRole("heading", { name: "Go straight to your palette" })).toBeInViewport();
    await pathways.getByRole("link", { name: "Quick: 7 questions" }).click();
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
  });

  test("early access is described as optional and for shopping, not the quiz", async ({ page }) => {
    await page.goto(landing);
    await expect(page.locator("#early-access")).toContainText("upcoming seasonal shopping");
    await expect(page.locator("#early-access")).toContainText("You don't need to join to use the free assessment");
  });

  for (const [slug, name] of paletteSlugs) {
    test(`"I know my season" reaches ${name}`, async ({ page }) => {
      await page.goto(landing);
      await page.getByRole("link", { name: "Choose my season" }).first().click();
      await expect(page).toHaveURL(`${landing}#choose-your-season`);

      await page.locator("#choose-your-season").getByRole("link", { name: new RegExp(`View the ${name} palette`) }).click();
      await expect(page).toHaveURL(`/palettes/${slug}`);
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
    });
  }
});

test.describe("quick assessment", () => {
  test("starts from the landing page and gives a preliminary suggestion", async ({ page }) => {
    await page.goto(landing);
    await page.getByRole("link", { name: "Quick: 7 questions" }).click();
    await expect(page.getByText("Question 1 of 7")).toBeVisible();

    await answerUntilResult(page, quick(canonical["soft-summer"]));

    await expect(await resultHeading(page)).toHaveText("Your suggested season: Soft Summer");
    await expect(page.getByText("A preliminary result based on your 7 answers.")).toBeVisible();
    await expect(page.getByText(/This is an educational self-assessment/)).toBeVisible();
    await expect(page.locator("main")).not.toContainText(/\d+\s?%|accura|probabilit|scientific/i);

    await page.getByRole("link", { name: "Explore your palette: Soft Summer" }).click();
    await expect(page).toHaveURL("/palettes/soft-summer?from=assessment");
    await expect(page.getByRole("heading", { name: "Suggested by your self-assessment" })).toBeVisible();
  });

  test("asks for an answer instead of skipping a question", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.locator("form[novalidate]").getByRole("alert")).toContainText("Not sure");
    await expect(page.getByText("Question 1 of 7")).toBeVisible();
  });

  test("all Not sure: explains what is missing and offers the full assessment", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, {});

    await expect(await resultHeading(page)).toHaveText("We need a little more information");
    await expect(page.getByRole("button", { name: "Continue to the full assessment" }).first()).toBeVisible();
    await expect(page.locator("main")).not.toContainText("Your suggested season");
  });

  test("tied answers name both seasons without choosing one", async ({ page }) => {
    const answers = {
      hair_colour: NOT_SURE, eye_colour: NOT_SURE, skin_undertone: "golden", contrast: "medium",
      overall_depth: "medium", warm_cool_set: "warm", bright_muted_set: "no_difference",
    };
    expect(assess(answers).status).toBe("tie");

    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, answers);

    await expect(await resultHeading(page)).toHaveText("Your answers point equally to Warm Autumn and Warm Spring");
    await expect(page.getByText("Preliminary result", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue to the full assessment" })).toBeVisible();

    // T14.1 (staging QA): the two explanations name what they compare, so they
    // never read as contradicting each other: people's coloring (from the
    // assessment) versus the palettes themselves.
    const main = page.locator("main");
    await expect(main).toContainText(/Your coloring: people with \w+ \w+ and \w+ \w+ coloring differ most in \w+/);
    await expect(main).toContainText(/Biggest difference between the palettes: \w+\./);
    await expect(main).not.toContainText(/ differ most on /);
  });

  test("a single result is a centred two-column composition on desktop and stacked on a phone", async ({ page }) => {
    for (const [width, height] of [[1440, 900], [375, 812]] as const) {
      await page.setViewportSize({ width, height });
      await page.goto(`${quiz}?mode=quick`);
      await answerUntilResult(page, quick(canonical["soft-summer"]));
      await expect(await resultHeading(page)).toHaveText("Your suggested season: Soft Summer");
      const layout = await page.evaluate(() => {
        const card = document.querySelector("[aria-label^='Explore your palette']")!.closest("div.flex-col")!.getBoundingClientRect();
        const traits = document.getElementById("characteristics-heading")!.getBoundingClientRect();
        const heading = document.querySelector("h1")!;
        return { cardTop: card.top, cardBottom: card.bottom, traitsTop: traits.top, traitsLeft: traits.left, cardRight: card.right, align: getComputedStyle(heading).textAlign };
      });
      if (width === 1440) {
        expect(layout.align).toBe("center");
        expect(layout.traitsLeft).toBeGreaterThan(layout.cardRight); // side by side
        expect(Math.abs(layout.traitsTop - layout.cardTop)).toBeLessThan(40);
      } else {
        expect(layout.traitsTop).toBeGreaterThan(layout.cardBottom); // stacked
      }
    }
  });

  test("ambiguous answers show candidates, not a season", async ({ page }) => {
    const answers = {
      hair_colour: "medium_ash_brown", eye_colour: "hazel", skin_undertone: "neutral", contrast: "medium",
      overall_depth: "light", warm_cool_set: "no_difference", bright_muted_set: "no_difference",
    };
    const expected = assess(answers);
    expect(expected.status).toBe("no-clear-match");

    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, answers);

    await expect(await resultHeading(page)).toHaveText("Your answers sit between several palettes");
    await expect(page.locator("main")).not.toContainText("Your suggested season");
    for (const { season } of expected.alternatives) {
      await expect(page.getByRole("link", { name: `Explore this palette: ${seasons[season].name}` })).toBeVisible();
    }
  });
});

test.describe("full assessment", () => {
  test("quick answers carry over and the full result can differ from the preliminary one", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, quick(canonical["cool-winter"]));
    // L1: the quick path suggests Clear Winter for this answer set.
    await expect(await resultHeading(page)).toHaveText("Your suggested season: Clear Winter");

    await page.getByRole("button", { name: "Continue to the full assessment" }).click();
    await expect(page.getByText("Question 8 of 14")).toBeVisible();

    // Back shows the earlier quick answer, still selected.
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByText("Question 7 of 14")).toBeVisible();
    await expect(page.locator('input[name="bright_muted_set"][value="bright"]')).toBeChecked();
    await page.getByRole("button", { name: "Continue" }).click();

    await answerUntilResult(page, comprehensive(canonical["cool-winter"]));
    await expect(await resultHeading(page)).toHaveText("Your suggested season: Cool Winter");
    await expect(page.getByText(/preliminary/i)).toHaveCount(0);
  });

  test("going back and changing an answer updates the result", async ({ page }) => {
    const answers = quick(canonical["soft-autumn"]);
    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, answers);
    await expect(await resultHeading(page)).toHaveText("Your suggested season: Soft Autumn");

    await page.getByRole("button", { name: "Back to change answers" }).click();
    await expect(page.getByText("Question 7 of 7")).toBeVisible();
    await expect(page.locator('input[name="bright_muted_set"][value="muted"]')).toBeChecked();
    await page.getByRole("button", { name: "Back" }).click();
    await choose(page, "warm_cool_set", "cool");
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Continue" }).click();

    const expected = assess({ ...answers, warm_cool_set: "cool" });
    expect(expected.primary).not.toBe("soft-autumn");
    await expect(await resultHeading(page)).not.toHaveText("Your suggested season: Soft Autumn");
  });

  test("starts directly in full mode with 14 questions", async ({ page }) => {
    await page.goto(landing);
    await page.getByRole("link", { name: "Full: 14 questions" }).click();
    await expect(page.getByText("Question 1 of 14")).toBeVisible();
  });
});

test.describe("leaving and choosing a season", () => {
  test("'I already know my season' is available during the quiz", async ({ page }) => {
    await page.goto(`${quiz}?mode=full`);
    await choose(page, "hair_colour", "auburn");
    await page.getByRole("button", { name: "Continue" }).click();

    await page.getByRole("link", { name: "I already know my season" }).click();
    await expect(page).toHaveURL(`${landing}#choose-your-season`);
  });

  test("Back from the first question returns to the intro", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.getByRole("heading", { name: "Before you start" })).toBeVisible();
    await page.getByRole("button", { name: /Full assessment/ }).click();
    await expect(page.getByText("Question 1 of 14")).toBeVisible();
  });
});

test.describe("keyboard and screen readers", () => {
  test("the quick assessment can be completed with the keyboard alone", async ({ page, browserName }) => {
    const tab = tabKey(browserName);
    await page.goto(`${quiz}?mode=quick`);
    // Until the quiz has rendered, the first <h2> on the page is a footer heading.
    await expect(page.getByText("Question 1 of 7")).toBeVisible();

    for (let step = 0; step < quickQuestionIds.length; step++) {
      const heading = page.getByRole("heading", { level: 2 }).first();
      if (step === 0) await heading.focus();
      await expect(heading).toBeFocused();
      // Questions with swatches offer "Describe colors in words" before the options.
      if (await page.getByRole("button", { name: "Describe colors in words" }).count()) {
        await page.keyboard.press(tab);
        await expect(page.getByRole("button", { name: "Describe colors in words" })).toBeFocused();
      }
      await page.keyboard.press(tab); // into the radio group
      await page.keyboard.press("ArrowDown"); // select an option
      await expect(page.locator("form[novalidate] input[type=radio]:checked")).toHaveCount(1);
      await page.keyboard.press(tab); // Back
      await page.keyboard.press(tab); // Continue
      await expect(page.getByRole("button", { name: "Continue" })).toBeFocused();
      await page.keyboard.press("Enter");
    }

    await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
    await expect(page.getByText(/This is an educational self-assessment/)).toBeVisible();
  });

  test("comparison options are neutral to sight and named for screen readers", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await answerUntilResult(page, {}); // reach the result…
    await page.getByRole("button", { name: "Back to change answers" }).click(); // …then step back to Q7
    await page.getByRole("button", { name: "Back" }).click(); // Q6: warm/cool comparison

    await expect(page.locator("label[for='warm_cool_set-warm']")).toContainText("Set A");
    await expect(page.locator("label[for='warm_cool_set-cool']")).toContainText("Set B");
    await expect(
      page.getByRole("radio", {
        name: /^Set A\s*:\s*Coral: light orange-red; Camel: light brown; Moss green: medium, soft yellow-green$/,
      }),
    ).toBeAttached();
    await expect(page.locator("form[novalidate]")).not.toContainText(/warm|cool/i);
    await expect(page.locator("form[novalidate]")).toContainText("Colors on screens are approximate");

    // Descriptions can be shown on screen; they still never name an answer.
    const toggle = page.getByRole("button", { name: "Describe colors in words" });
    await expect(toggle).toHaveAttribute("aria-pressed", "false");
    await expect(page.getByText("Rose: light pink; Blue-grey: light, soft blue; Teal green: medium, soft blue-green")).toHaveClass(/sr-only/);
    await toggle.click();
    await expect(toggle).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Rose: light pink; Blue-grey: light, soft blue; Teal green: medium, soft blue-green")).toBeVisible();
    await expect(page.locator("form[novalidate]")).not.toContainText(/warm|cool|bright|muted/i);
  });

  test("color descriptions stay on across questions once asked for", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    // Off by default: the description is in the option's name, not on screen.
    await expect(page.getByRole("radio", { name: /^Copper or red\s*:\s*Copper: medium orange-red$/ })).toBeAttached();
    const copper = page.getByText("Copper: medium orange-red", { exact: true });
    await expect(copper).toHaveClass(/sr-only/);
    await page.getByRole("button", { name: "Describe colors in words" }).click();
    await expect(copper).toBeVisible();
    await expect(copper).not.toHaveClass(/sr-only/);
    await page.locator('label[for="hair_colour-copper"]').click();
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Question 2 of 7")).toBeVisible();
    await expect(page.getByRole("button", { name: "Describe colors in words" })).toHaveAttribute("aria-pressed", "true");
    await expect(page.getByText("Icy blue: light, greyish blue; Grey: light grey with a hint of blue")).toBeVisible();
  });

  test("question and result screens have no serious accessibility violations", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    const scan = async () =>
      (await new AxeBuilder({ page }).include("main").withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze())
        .violations.filter((v) => v.impact === "serious" || v.impact === "critical")
        .map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" ")).slice(0, 3).join(" | ")}`);

    expect(await scan()).toEqual([]);
    await answerUntilResult(page, quick(canonical["warm-spring"]));
    expect(await scan()).toEqual([]);
  });
});

test.describe("mobile", () => {
  test.use({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });

  test("the quick assessment works by touch without horizontal scrolling", async ({ page }) => {
    await page.goto(landing);
    await page.getByRole("link", { name: "Quick: 7 questions" }).tap();
    // A full page load (the quiz starts in a document without analytics).
    await expect(page.getByText("Question 1 of 7")).toBeVisible();

    for (const [id, option] of Object.entries(quick(canonical["deep-autumn"]))) {
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow, id).toBeLessThanOrEqual(0);
      const card = page.locator(`label[for="${id}-${option}"]`);
      expect((await card.boundingBox())!.height, id).toBeGreaterThanOrEqual(44);
      await card.tap();
      await page.getByRole("button", { name: "Continue" }).tap();
    }

    await expect(await resultHeading(page)).toHaveText("Your suggested season: Deep Autumn");
  });
});

test.describe("privacy", () => {
  test("answers never leave the browser", async ({ page, guard }) => {
    const requests: { method: string; url: string; body: string | null }[] = [];
    page.on("request", (request) => requests.push({ method: request.method(), url: request.url(), body: request.postData() }));

    await page.goto(`${quiz}?mode=full`);
    await answerUntilResult(page, comprehensive(canonical["light-summer"]));
    await expect(await resultHeading(page)).toHaveText(/Light Summer/);

    const answerValues = Object.entries(canonical["light-summer"]).flatMap(([q, o]) => [q, `${q}=${o}`]);
    expect(requests.filter((r) => r.method !== "GET")).toEqual([]);
    expect(requests.filter((r) => answerValues.some((value) => r.url.includes(value)))).toEqual([]);
    expect(guard.externalRequests).toEqual([]);
  });

  test("saving progress is off by default and stores nothing", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await choose(page, "hair_colour", "black");
    await page.getByRole("button", { name: "Continue" }).click();

    await expect(page.getByRole("checkbox", { name: "Save progress on this device" })).not.toBeChecked();
    expect(await page.evaluate((key) => window.localStorage.getItem(key), storageKey)).toBeNull();
  });

  test("opt-in saving can be resumed after a reload and deleted", async ({ page }) => {
    await page.goto(`${quiz}?mode=quick`);
    await page.getByRole("checkbox", { name: "Save progress on this device" }).check();
    await choose(page, "hair_colour", "copper");
    await page.getByRole("button", { name: "Continue" }).click();
    await choose(page, "eye_colour", "hazel");
    await page.getByRole("button", { name: "Continue" }).click();
    await expect(page.getByText("Question 3 of 7")).toBeVisible();

    const saved = JSON.parse((await page.evaluate((key) => window.localStorage.getItem(key), storageKey))!);
    expect(saved.answers).toEqual({ hair_colour: "copper", eye_colour: "hazel" });

    await page.goto(quiz);
    await page.getByRole("button", { name: "Resume saved progress" }).click();
    await expect(page.getByText("Question 3 of 7")).toBeVisible();
    await page.getByRole("button", { name: "Back" }).click();
    await expect(page.locator('input[name="eye_colour"][value="hazel"]')).toBeChecked();

    await page.getByRole("button", { name: "Delete saved answers" }).click();
    expect(await page.evaluate((key) => window.localStorage.getItem(key), storageKey)).toBeNull();
    await expect(page.getByRole("checkbox", { name: "Save progress on this device" })).not.toBeChecked();

    await page.reload();
    await expect(page.getByRole("button", { name: "Resume saved progress" })).toHaveCount(0);
  });

  for (const [label, value] of [
    ["malformed JSON", "{oops"],
    ["an unknown question", JSON.stringify({ version: 1, mode: "quick", answers: { made_up: "x" }, path: ["hair_colour"], index: 0 })],
    ["an out-of-range index", JSON.stringify({ version: 1, mode: "quick", answers: {}, path: ["hair_colour"], index: 9 })],
  ] as const) {
    test(`ignores saved progress with ${label} and still works`, async ({ page }) => {
      await page.goto(quiz);
      await page.evaluate(([key, raw]) => window.localStorage.setItem(key, raw), [storageKey, value]);
      await page.reload();

      await expect(page.getByText("couldn't be restored")).toBeVisible();
      await expect(page.getByRole("button", { name: "Resume saved progress" })).toHaveCount(0);
      await page.getByRole("button", { name: /Quick assessment/ }).click();
      await expect(page.getByText("Question 1 of 7")).toBeVisible();

      await page.getByRole("button", { name: "Delete saved answers" }).click();
      expect(await page.evaluate((key) => window.localStorage.getItem(key), storageKey)).toBeNull();
      await expect(page.getByText("couldn't be restored")).toHaveCount(0);
    });
  }

  test("saved answers can be deleted from the resume prompt", async ({ page }) => {
    await page.goto(quiz);
    await page.evaluate((key) => window.localStorage.setItem(key, JSON.stringify({ version: 1, mode: "quick", answers: { hair_colour: "black" }, path: ["hair_colour", "eye_colour"], index: 1 })), storageKey);
    await page.reload();

    await page.getByRole("button", { name: "Delete saved answers" }).click();
    expect(await page.evaluate((key) => window.localStorage.getItem(key), storageKey)).toBeNull();
    await expect(page.getByRole("button", { name: "Resume saved progress" })).toHaveCount(0);
  });
});
