# Assessment engine (T4b)

This document covers the implementation of `docs/SEASONAL-ASSESSMENT-SPEC.md`:
the module layout, the threshold choices, test and sensitivity results, and
the known limitations. Date: 2026-12-02. Rubric version `2026-12-02.1`.

> **All results below come from synthetic answer sets.** They show that the
> rules are internally consistent, deterministic and free of defaults. They do
> not measure how often the assessment agrees with a trained colour analyst
> or with people who know their season. No accuracy, confidence or probability
> claim may be made from them.

## Module layout

| Path | Contents | Used by |
|---|---|---|
| `src/lib/seasons/` | Canonical identity of the 12 seasons (slug, name, family, dominant, sister, wheel order) and `getSeasonPalette()`, built on `paletteDetails` | Guides, assessment, future shopping |
| `src/lib/assessment/questions.ts` | Question bank as data: 7 quick, 7 comprehensive, 4 follow-ups; evidence per option | Assessment only |
| `src/lib/assessment/profiles.ts` | Person-classification profile vectors | **Assessment only.** Not exported from `@/lib/assessment`; tests fail if anything in `src` outside the module imports them |
| `src/lib/assessment/score.ts` | `summarise`, `rankSeasons`, `decide`, `assess`, `nextFollowUp`, `thresholds` | T5 UI |

The engine is pure. It makes no network, storage, clock or randomness calls,
and a static test enforces this. It also never resolves a tie by list order.

The old `seasonal-analysis-tool.tsx` and `SeasonalAnalysis.json` are left
untouched. They aren't rendered anywhere, and T5 removes them.

## API

```ts
import { assess, nextFollowUp, quickQuestionIds, comprehensiveQuestionIds } from "@/lib/assessment";

const result = assess({ hair_colour: "auburn", skin_undertone: "golden", … });
result.status;       // "ok" | "tie" | "no-clear-match" | "needs-more-answers"
result.primary;      // SeasonSlug | null (only for "ok")
result.tied;         // SeasonSlug[] (only for "tie")
result.alternatives; // { season, close }[]
result.explanation;  // structured items; the UI owns the wording

nextFollowUp(answers); // follow-up question id, or null
```

Unknown question or option ids, for example from stale saved progress, are
ignored and listed in `result.ignoredAnswers`. They never throw.

## Thresholds

All thresholds are global, and none varies by season.

| Name | Value | Why |
|---|---|---|
| `fullCoverageWeight` | 2 | Two direct observations give a dimension full coverage |
| `minCoverage` | 0.5 | Equals one full-weight observation, or two weaker ones, per dimension. Chroma *or* contrast is enough |
| `minSources` | 3 | Never classify from fewer than three independent questions |
| `poorFit` | 0.45 | The fully neutral answer set scores 0.556 and must not get a season. The loosest canonical fit is 0.443 (quick Light Spring). See L7 |
| `tie` | 0.03 | Well below the typical gap between a canonical fit and its runner-up (0.056–0.369). Distances are rounded to 0.001 first |
| `close` / `alternative` | 0.10 / 0.20 | Presentation only: which runners-up are shown, and which are marked close |
| `conflict` | 0.5 | Mean absolute deviation of half the scale. For example, one clearly warm and one clearly cool answer give 1.0 |

## Test results

`npm test`: **8 files, 123 tests, all passing**. 83 of them are new
assessment and season tests.

| Area | What is tested |
|---|---|
| Question bank | 7/14/4 counts; unique ids; "Not sure" everywhere with no evidence; valid dimensions, directions and the three weight classes only; one evidence item per dimension per option; olive gives no evidence and is flagged; no preference wording |
| Shared seasons | Slugs and names match `paletteDetails` and the hero data; sisters are mutual and share a dominant; the wheel is closed; palettes exist; person profiles are not imported outside the assessment |
| All 12 seasons | Canonical comprehensive answers: 12/12 primary. Canonical quick: 11/12 primary, and Cool Winter appears as the alternative to Clear Winter (L1). Every season is reachable |
| Mixed answers | 6 hedged, partly unsure or contradictory sets. Each suggests an acceptable season and never an implausible one. The acceptable and implausible lists were written before the engine ran |
| Missing answers | Empty, all "Not sure" and any single answer give `needs-more-answers`. Missing dimensions are listed. Chroma *or* contrast is enough. Hair and eyes both "Not sure" never excludes anyone (12 seasons × 2 paths). Unknown ids are ignored and reported |
| Conflicts | Flagged and explained; the result follows the balance of evidence; an exactly balanced dimension reads "balanced" |
| Ties | A constructed exact tie returns `tie` with both seasons and no primary; reversing the profile data doesn't change the ranking; fully neutral answers give `no-clear-match` with 3 candidates |
| Boundaries | At and just past every threshold (coverage, sources, poor fit, tie, close/alternative, maximum alternatives) |
| Repeatability | Identical output for identical input and for reversed answer order |
| Every quick combination (122,880) | A primary appears only with `ok`, ties only with `tie`; no season without chroma or contrast evidence; all 12 seasons occur as a primary |
| Inclusion | Dark hair and eyes with soft or clear, low- or high-contrast answers never give a Deep season, and alone give `needs-more-answers`; overall depth changes only the value dimension; every depth (light, medium, deep) reaches all four families |
| Follow-ups | Waits for all 14 core answers; picks a low-coverage dimension, then a conflicted one; never repeats; at most 3; none for a clear, consistent set |

### Mutation checks

Each of these deliberate bugs was introduced, run against the suite, and then
reverted:

| Mutation | Tests failing |
|---|---|
| Insufficient evidence falls back to the top-ranked season | 9 |
| Ties resolved by list order | 2 |
| Olive scored as a neutral hue | 1 |

### Every quick-path combination

There are 122,880 combinations, counting every option including "Not sure".
Each combination counts once, which is **not** how real answers are
distributed.

| Status | Combinations |
|---|---:|
| `ok` | 63,542 (52%) |
| `no-clear-match` | 35,825 (29%) |
| `needs-more-answers` | 15,120 (12%) |
| `tie` | 8,393 (7%) |

Primary counts among `ok`: Soft Autumn 13,172 · Clear Spring 12,254 · Soft
Summer 11,359 · Clear Winter 8,915 · Deep Autumn 2,928 · Light Summer 2,922 ·
Light Spring 2,803 · Deep Winter 2,299 · Warm Spring 2,258 · Warm Autumn 2,068
· Cool Summer 1,645 · Cool Winter 919.

The Soft and Clear seasons win the most combinations because they're defined
by chroma and contrast, which here come from just two questions. The Warm,
Cool, Light and Deep seasons each need several consistent answers on one
dimension. This is a property of the rubric, not a measure of how common each
season is (L5).

## Sensitivity

Run `npx vitest run tests/assessment/sensitivity.test.ts --silent=false` to
reproduce. It uses 30 cases: 12 comprehensive canonical, 12 quick canonical
and 6 mixed. "Lost" means the intended season dropped out of the suggestions
entirely.

**Removing one question** (setting it to "Not sure"):

| Question | Primary changed | Intended lost |
|---|---:|---:|
| hair_colour | 3 | 0 |
| eye_colour | 2 | 0 |
| skin_undertone | 1 | 1 (quick Cool Winter) |
| contrast | 3 | 0 |
| overall_depth | 2 | 1 (a hedged mixed set becomes `needs-more-answers`, as designed) |
| warm_cool_set | 2 | 1 (quick Cool Winter) |
| bright_muted_set | 0 | 0 |
| eye_pattern, light_deep_set, white_vs_cream | 0 | 0 |
| black_vs_soft_dark, lips_cheeks, metal_comparison | 1 each | 0 |
| saturated_colours | 2 | 0 |

No single removal leaves a comprehensive canonical set without enough
evidence, and no question dominates.

**Evidence weight classes ±0.2:**

| Class | −0.2 | +0.2 |
|---|---|---|
| 1.0 | **13 changed, 12 lost**: every quick case becomes `needs-more-answers` (see below) | 1 changed, 0 lost |
| 0.7 | 0 changed | 1 changed, 0 lost |
| 0.5 | 1 changed, 0 lost | 1 changed, 0 lost |

**Thresholds ±20%:** `tie`, `close`, `alternative` and `conflict` changed
nothing. `poorFit` at 0.36 changed 2 results (quick Light Spring and Light
Summer become `no-clear-match`; neither intended season is lost); at 0.54 it
changed nothing. `fullCoverageWeight` 1.6 changed 1 result. Raising
`fullCoverageWeight` to 2.4, or `minCoverage` to 0.6, makes **every quick
case** `needs-more-answers`.

**What this shows:** the ranking is stable. The one cliff is a coupling in the
sufficiency rule. The quick path has exactly one chroma question and one
contrast question, each a full-weight observation giving coverage of exactly
0.5, which is the minimum. Any change that makes one observation worth less
than the minimum excludes all quick results. This is intended: "at least one
direct observation per dimension". It is recorded so that future threshold
or weight edits don't break the quick path by accident. If the quick path
needs more headroom, the fix is a question (more evidence), not a lower
threshold.

## Limitations

- **L1:** the quick path can't reliably separate Cool Winter from Clear
  Winter. It suggests Clear Winter, with Cool Winter as the alternative.
  Removing either quick hue answer loses Cool Winter from the suggestions.
- **L2:** self-reported answers depend on lighting, screens, make-up,
  tanning and dye.
- **L3:** on-screen swatches are approximate.
- **L4:** olive undertones give no hue evidence, so those users rely on the
  comparison questions.
- **L5:** combination counts are not prevalence. No real-world calibration
  exists.
- **L6:** the profiles and weights are provisional heuristics. Change them
  only as a reviewed data change, and bump `RUBRIC_VERSION`.
- **L7:** quick Light Spring (0.443) and Light Summer (0.373) fit loosely,
  close to `poorFit` (0.45). Real Light seasons answering the quick path may
  often get `no-clear-match`, which T5 should route to the comprehensive
  path.
- **L8:** answer wording and swatch choices in `questions.ts` are functional
  placeholders. The comparison sets must be designed in T5 so that each pair
  differs on one dimension only.
