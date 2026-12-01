# Seasonal colour self-assessment: specification (T4a)

Status: **approved with amendments** (2026-12-02). The profiles, weights and
thresholds are **provisional heuristics**, reviewable as data changes.
Date: 2026-12-02.

## 1. Purpose and framing

Look Palette is a free, affiliate-funded seasonal shopping platform. The
assessment is an **optional entry path** for visitors who don't know their
season. Visitors who already do pick it directly ("I know my season") and never
see the quiz. See `IMPLEMENTATION-PLAN.md`.

**Scope boundary.** The assessment classifies a *person* into one of the 12
seasons, using heuristics about their colouring. Its output is a season slug.
It is **not** a product-colour matching algorithm. Shopping uses the shared
season identity and palette data (slugs, swatches, neutrals) and its own,
separate product-colour logic. It never reads the assessment's dimensions,
evidence or person profiles.

The assessment is an **indicative styling self-assessment**, not a scientific
classification. It runs entirely in the browser. It makes no AI or paid API
calls, sends no answers or images to any server, and needs no account or email.

User-facing wording rules:

- Say "suggested season", "closest match" and "also worth comparing".
- Never show percentages, probabilities, "accuracy" or scores out of 10. The
  current tool shows `confidence/10`, which implies a precision that the inputs
  cannot support.
- Every result says that lighting, make-up, tanning, hair dye and screen
  colour affect answers, and that trying colours in person is the real test.

### Scope limits (cost control)

| | Quick | Comprehensive |
|---|---|---|
| Core questions | 7 | 14 (the 7 quick ones plus 7 more) |
| Adaptive follow-ups | 0 | 0–3 |
| Maximum | 7 | 17 |

No photo upload, camera or image processing. One question bank serves both
paths, so answers carry over when someone continues from quick to
comprehensive.

## 2. Gap analysis of the current implementation

Sources: `src/lib/data/SeasonalAnalysis.json` (8 questions) and
`src/components/seasonal-analysis-tool.tsx`. The component is not rendered by
any page, so none of these defects is live.

### 2.1 Implementation defects (confirmed in code)

| # | Defect | Evidence |
|---|---|---|
| 1 | Required-answer check is inverted. Answering a required question *blocks* progress; skipping it lets you continue | `if (currentQuestion.required && answers[currentQuestion.id]!)`; the `!` is a non-null assertion, not a negation |
| 2 | Zero scores fall to one side | `totals.value >= 0 ? "dark" : "light"`, and the same for warm and bright. A neutral or unanswered axis becomes dark, warm and bright |
| 3 | Biased tie order | Axes are sorted by `abs(score)`. Equal scores keep the array order (value, hue, chroma), so value wins ties |
| 4 | Contrast is collected but never used | `totals.contrast` is summed and then ignored |
| 5 | Silent default | `seasonMap[combination] ?? "Light Spring"`, plus `getPaletteData` falls back to `allPaletteSummaries[0]` |
| 6 | Classification ignores most of the evidence | Each result uses only the top two traits. For example, the Deep and Light results ignore chroma entirely, and Soft Autumn is "muted + warm" while Warm Autumn is "warm + muted", so the result depends on which sum is larger, not on fit |
| 7 | Inconsistent scales | Hair value runs from −2 to +3, which leans dark. Undertone uses ±3, metal ±2 and sun ±1. The weights are undocumented |
| 8 | Unsupported precision | The `confidence: 5 + abs(score)` value is shown as "High (8/10)" |

### 2.2 Coverage by dimension

| Dimension | Current inputs | Assessment |
|---|---|---|
| Warm/cool (hue) | hair, eyes, undertone (vein test), jewellery, sun reaction | **Over-weighted, partly unreliable.** The vein test is a weak signal. Sun reaction mostly reflects melanin, not undertone |
| Light/deep (value) | hair, eyes, **skin depth**, sun reaction | **Biased.** Absolute skin depth and tanning push deeper skin towards Deep and warm. The help text asks for depth "relative to your ethnicity", which is unclear and shouldn't be needed |
| Soft/bright (chroma) | two *preference* questions ("bright colours feel…") | **Inadequate.** These ask about taste, not appearance, and nothing physical contributes |
| Contrast | hair, eyes, preference questions | **Ignored** by scoring, and the mapping is odd (light-blue eyes add +1 contrast) |
| Uncertainty | no "not sure" option on hair, eyes or skin depth | **Missing** |

Other gaps: no grey/white or colour-treated hair option, no olive undertone,
eye options miss black-brown and blue-green, and there are no visual
comparisons.

**Conclusion:** the existing 8 questions cannot support a 12-season result. They
can't distinguish the Soft, Clear and True (Warm/Cool) seasons, because those
differ mainly in chroma and contrast, which the questions barely measure. A
revised question set is needed (section 5).

## 3. Dimensions

Each dimension is scored on a signed scale from −1 to +1.

| Key | Dimension | −1 | +1 | What it means |
|---|---|---|---|---|
| `hue` | Undertone / temperature | cool | warm | Whether golden or rosy/blue-based colours harmonise |
| `value` | Lightness / depth | light | deep | How light or deep the person's **overall colouring** reads, combining hair, eyes and skin |
| `chroma` | Soft / bright | soft (muted) | bright (clear) | Whether clear, saturated colours or blended, greyed colours look natural |
| `contrast` | Contrast | low | high | The difference in lightness between hair, eyes and skin, **relative to each other** |

Inclusion rules:

- No question asks about ethnicity. No single feature, and in particular not
  skin depth, determines any dimension.
- Value is "overall colouring". Skin is one part of it, judged together with
  hair and eyes.
- Contrast is relative, so any skin depth can be high or low contrast.
- Tanning tendency and vein colour are **dropped**. Tanning confounds melanin
  with undertone, and the vein test is unreliable.

## 4. The 12 season profiles

Each season is a target point on the four dimensions. The values encode the
standard 12-season structure: one dominant characteristic, plus a secondary
one that the season shares with its neighbour. They are consistent with the
existing palette guides in `src/lib/data/paletteDetails.ts`. For example,
Clear Spring is described as "bright… high contrast… golden or neutral-warm",
and Soft Summer as "muted… neutral or neutral-cool… soft".

| Season | Dominant | hue | value | chroma | contrast |
|---|---|---:|---:|---:|---:|
| Light Spring | light | +0.5 | −1 | +0.3 | −0.3 |
| Warm Spring | warm | +1 | −0.3 | +0.5 | 0 |
| Clear Spring | bright | +0.4 | 0 | +1 | +0.8 |
| Light Summer | light | −0.5 | −1 | −0.3 | −0.3 |
| Cool Summer | cool | −1 | −0.2 | −0.5 | −0.2 |
| Soft Summer | soft | −0.4 | 0 | −1 | −0.6 |
| Soft Autumn | soft | +0.4 | 0 | −1 | −0.6 |
| Warm Autumn | warm | +1 | +0.3 | −0.5 | 0 |
| Deep Autumn | deep | +0.5 | +1 | −0.2 | +0.4 |
| Deep Winter | deep | −0.5 | +1 | +0.3 | +0.8 |
| Cool Winter | cool | −1 | +0.4 | +0.6 | +0.6 |
| Clear Winter | bright | −0.4 | 0 | +1 | +1 |

The table has one structural rule: each **dominant** characteristic sits at
±1, and each **secondary** one sits at about ±0.3 to ±0.6. No value was
adjusted to make a particular season reachable.

Prototype checks of the geometry:

- Each profile is at least 0.80 (Euclidean distance) from every other profile.
  The closest pairs are Clear Spring/Clear Winter and Soft Summer/Soft Autumn,
  which are sister seasons.
- Moving any one dimension of any profile by ±0.25 never changes the nearest
  season (96/96).

**Sister seasons** (sharing a dominant characteristic):
Light Spring/Light Summer, Soft Summer/Soft Autumn, Deep Autumn/Deep Winter,
Clear Winter/Clear Spring, Warm Spring/Warm Autumn, Cool Summer/Cool Winter.

**Wheel order** (each season sits next to the two it blends into; used for T6
comparisons):
Light Spring, Light Summer, Cool Summer, Soft Summer, Soft Autumn, Warm Autumn,
Deep Autumn, Deep Winter, Cool Winter, Clear Winter, Clear Spring, Warm Spring,
and back to Light Spring.

**Where the data lives.**

- **Shared season module (`src/lib/seasons/`):** season identity (slug,
  name, family, sisters, wheel order) and palette data. Guides, the
  assessment, and later shopping all use it.
- **Assessment module (`src/lib/assessment/`):** these **profile vectors**,
  which are heuristics for classifying a person. Shopping does not use them.

## 5. Question framework

Every question offers **"Not sure"**, which records the answer but adds no
evidence. Visual questions use illustrated swatches. Comparison questions ask
the user to look in daylight, without make-up, holding the colours (fabric, or
the phone screen in a mirror) near the face, and to judge which makes the skin
look clearer and more even.

Each answer contributes **evidence**: a direction from −1 to +1 on one or more
dimensions, with a weight. There are only three weights, set by the type of
observation, never by season:

- **1.0**: direct observation of the person's own colouring, or a side-by-side
  colour comparison.
- **0.7**: the secondary signal of a feature, for example the warmth of hair
  colour when the main signal is its depth.
- **0.5**: weaker secondary signals, such as the hue of eye colour, eye pattern
  as a contrast signal, and the chroma side-effects of Q10 and Q11.

No question asks about taste or preference. Every question asks about an
observation of the person or a side-by-side comparison.

### 5.1 Quick assessment (7)

| # | Question | Input | Options → evidence |
|---|---|---|---|
| Q1 | Natural hair colour, at the roots or before greying/dyeing | Image grid | light ash blonde: V −0.9, H −0.5 · light golden/strawberry blonde: V −0.9, H +0.6 · dark ash blonde/light ash brown: V −0.4, H −0.5 · light golden brown: V −0.4, H +0.5 · medium ash brown: V +0.1, H −0.4 · medium warm/chestnut brown: V +0.1, H +0.4 · copper/red: V −0.2, H +1 · auburn: V +0.4, H +0.8 · dark brown: V +0.7, H 0 · black: V +1, H 0 · grey/white: none, offers a follow-up for the earlier colour · not sure. (V weight 1.0, H weight 0.7) |
| Q2 | Eye colour | Image grid | icy blue/grey: V −0.6, H −0.6 · blue-green: V −0.3, H −0.2 · green: V −0.2, H 0 · hazel: V 0, H +0.4 · amber/light brown: V +0.2, H +0.7 · medium brown: V +0.4, H 0 · dark/black-brown: V +0.9, H 0 · not sure. (V weight 0.7, H weight 0.5) |
| Q3 | Skin undertone in daylight (jawline or inner arm) | Illustrated swatches at several depths | pink/rosy: H −1 · golden/peach: H +1 · neutral/mixed: H 0 · olive: **no evidence, marked ambiguous** (see 5.4) · not sure |
| Q4 | Contrast between hair, eyes and skin. Tip: look at a greyscale photo on your phone; nothing is uploaded | Illustrated examples at several depths | low (features blend): K −1 · medium: K 0 · high (hair or eyes stand out strongly): K +1 · not sure |
| Q5 | Overall colouring, as seen in that greyscale view | Illustrated scale | light: V −1 · medium: V 0 · deep: V +1 · not sure |
| Q6 | Warm vs cool swatch set (e.g. coral/camel vs raspberry/blue-grey, matched for lightness and chroma) | Side-by-side swatches | warm: H +1 · cool: H −1 · no difference: H 0 · not sure |
| Q7 | Bright vs muted swatch set (matched for hue and lightness) | Side-by-side swatches | bright: C +1 · muted: C −1 · no difference: C 0 · not sure |

### 5.2 Comprehensive additions (7)

| # | Question | Options → evidence |
|---|---|---|
| Q8 | Eye pattern | clear, distinct (gem-like, defined ring): C +0.8, K +0.3 (weight 0.5) · soft, blended, multi-tonal: C −0.8 · in between: C 0 · not sure |
| Q9 | Light vs deep swatch set (same hues) | light: V −1 · deep: V +1 · no difference: V 0 · not sure |
| Q10 | Pure black vs softer dark (charcoal or chocolate) near the face | black looks crisp: K +1, C +0.5 (weight 0.5) · black looks heavy, softer dark is better: K −0.5, C −0.5 (weight 0.5) · no difference: K 0 · not sure |
| Q11 | Pure white vs cream or ivory | white: H −0.7, C +0.3 (weight 0.5) · cream: H +0.7, C −0.2 (weight 0.5) · no difference: H 0 · not sure |
| Q12 | Natural lip and cheek colour, without make-up | rosy/berry: H −0.7 · peach/coral: H +0.7 · brownish/neutral: H 0 · not sure |
| Q13 | Very saturated colours (e.g. bright cobalt, fuchsia) | you look vibrant: C +1 · the colour overpowers you: C −1 · fine either way: C 0 · not sure |
| Q14 | Observed metal comparison: hold a gold-toned and a silver-toned item (jewellery, foil or fabric) against your bare skin in daylight. Which makes the skin look more even? This replaces "which metal do you prefer" | gold: H +1 · silver: H −1 · no difference: H 0 · not sure |

### 5.3 Adaptive follow-ups (comprehensive only, at most 3)

After the 14 core questions, the engine picks follow-ups deterministically, in
this order:

1. **Under-covered dimension.** If a dimension's coverage is below 0.5, ask
   that dimension's second comparison pair.
2. **Conflicted dimension.** If a dimension's conflict is 0.5 or more, ask its
   second comparison pair.
3. **Close call.** If the top two seasons are within the "close" margin, ask
   the comparison pair for the dimension where their profiles differ most.

The second comparison pairs are: warm/cool (peach vs rose pink), bright/muted
(clear vs dusty teal), light/deep (pastel vs deep of the same hue), and contrast
(a black-and-white outfit vs a tonal one). Each pair is used at most once.

Removed from the current set: vein test, sun reaction, the "bright colours
feel…" and "high-contrast outfits look…" preference questions (replaced by
Q7, Q10 and Q13), metal *preference* (replaced by the observed comparison in
Q14), and skin depth as its own question (folded into Q5's overall reading).

### 5.4 Olive and other ambiguous answers

Olive skin often shows both golden and greenish-grey or cool tones, so it does
not fit the warm/cool axis. Choosing olive:

- adds **no** hue evidence (it is not treated as neutral, warm or cool);
- sets an `ambiguousUndertone` flag, which the explanation reports;
- in the comprehensive path, triggers the warm/cool follow-up pair if hue
  coverage is below 0.5.

Hue then comes from the other hue questions. If they are also missing, the
result is `needs-more-answers` for hue rather than a guess.

## 6. Scoring architecture

The engine is a pure TypeScript module (`src/lib/assessment/`). It has no I/O
and is deterministic: the same answers always give the same output, regardless
of answer order.

```
answers ─► evidence (question bank data)
        ─► per-dimension summary { score, coverage, conflict, sources }
        ─► coverage-weighted distance to each of the 12 profiles
        ─► decision rules ─► result { status, primary?, alternatives, tied, ranking, explanation }
```

### 6.1 Per dimension

- `score` = the weighted mean of the evidence directions, from −1 to +1.
  It is 0 when there is no evidence.
- `coverage` = min(1, total evidence weight ÷ 2). Two full-weight observations
  give full coverage.
- `conflict` = the weighted mean absolute deviation of the evidence from
  `score`, from 0 to 2.
- `sources` = the questions that contributed.

### 6.2 Ranking

The distance to season *s* is a root-mean-square distance, with each dimension
weighted by its coverage:

D(s) = √( Σ_d coverage_d · (score_d − profile_s,d)² / Σ_d coverage_d )

Dimensions without evidence drop out instead of pulling towards 0. Distances
are rounded to 3 decimal places before comparison. The ranking sorts by
distance, then by slug alphabetically, but **only to make the list order
stable**. Equal distances are always *reported* as a tie and are never
resolved silently.

### 6.3 Decision rules

All thresholds are global constants. None of them varies by season.

**Sufficiency is defined by independent evidence and dimension coverage, not
by which features were answered.**

- Each question is one independent source, and contributes at most one
  evidence item per dimension.
- Coverage is built only from those items, so no dimension can reach
  sufficiency through one question repeated.
- No specific question is required. Someone who answers "Not sure" for hair
  or eye colour can still get a result from the undertone, overall-colouring,
  contrast and comparison questions. In the prototype, quick-path answers
  with hair and eyes both "Not sure" gave 9 `ok`, 1 `tie` and 2
  `no-clear-match` results, and no `needs-more-answers`.
- The rule "not from one characteristic alone" is met because every status
  except `needs-more-answers` needs evidence on at least three dimensions,
  drawn from at least three independent questions.

| Status | Rule | User sees |
|---|---|---|
| `needs-more-answers` | hue or value coverage below 0.5; **or** neither chroma nor contrast at 0.5 or above; **or** fewer than 3 independent answered questions | Which characteristics still need answers. **No season** |
| `no-clear-match` | best distance above 0.45 | "Your answers sit between several palettes", with the top 3 to compare. **No primary** |
| `tie` | two or more seasons within 0.03 of the best | All tied seasons as joint suggestions |
| `ok` | otherwise | A primary suggestion |

Alternatives are seasons within 0.20 of the best, up to 3. A season within
0.10 is labelled a "close alternative". Any dimension with conflict of 0.5 or
more is called out in the explanation, e.g. "your undertone answers pointed
both ways".

The thresholds are prototype values. T4b sets them once against the test
fixtures in section 8, documents them, and does not tune them per season.

### 6.4 Explanation (no numbers shown)

- Per dimension, a label from `score`:
  - |s| < 0.25: "balanced / neutral"
  - 0.25 to 0.6: "leans warm" (or cool, light, deep and so on)
  - 0.6 or more: "clearly warm" (and so on)
  - If coverage is below 0.5, append "(limited information)".
- The top 2–3 contributing answers per dimension, in plain language.
- Why the primary beats each alternative: the dimension with the largest
  profile difference, e.g. "Soft Summer rather than Cool Summer because your
  answers favoured muted over clearer colours".

### 6.5 Output contract (consumed by T5, T6 and later shopping)

```ts
type SeasonSlug = "light-spring" | … | "clear-winter"; // from src/lib/seasons

interface AssessmentResult {
  status: "ok" | "tie" | "no-clear-match" | "needs-more-answers";
  primary: SeasonSlug | null;          // null unless status is "ok"
  tied: SeasonSlug[];                  // non-empty only when status is "tie"
  alternatives: { season: SeasonSlug; close: boolean }[];
  ranking: { season: SeasonSlug; distance: number }[]; // all 12, for debugging and tests
  dimensions: Record<Dimension, { score: number; coverage: number; conflict: number; sources: string[] }>;
  missing: Dimension[];
  flags: ("ambiguousUndertone" | "conflict:hue" | "conflict:value" | "conflict:chroma" | "conflict:contrast")[];
  explanation: ExplanationItem[];      // structured, so the UI controls the wording
  version: string;                     // question bank and rubric version
}
```

Downstream features only need a `SeasonSlug`. Share links carry the slug, and
optionally the rubric version, never answers.

## 7. Prototype evidence (2026-12-02)

> **Validation status: synthetic fixtures only.** Everything below comes from
> answer sets *we wrote* to represent each season, plus exhaustive
> combinations of answers. It shows that the rules are internally consistent:
> every season is reachable, there are no defaults, and the output is
> deterministic. It does **not** measure real-world classification accuracy.
> We have no labelled data from real people, and we make no accuracy,
> confidence or probability claims. Any future real-world validation (for
> example, opt-in comparison with people who already know their season)
> needs a separate proposal with a privacy review.

A throwaway prototype of sections 4–6, rerun with the amended rules (no
feature requirement, olive gives no evidence, Q14 as an observed
comparison), ran one plausible answer set per season, based on the
descriptions in `paletteDetails.ts`. T4b turns these into committed tests,
and adds non-idealised fixtures.

| Check | Result |
|---|---|
| Comprehensive (14 questions): intended season ranks first, using synthetic fixtures | **12/12.** The narrowest margin is Cool Winter over Clear Winter, shown as a close alternative |
| Quick (7 questions): intended season ranks first, using synthetic fixtures | **11/12.** The Cool Winter answer set gives Clear Winter, with Cool Winter as the alternative |
| Quick with 6 questions (no Q5) | 11/12, and Light Spring gives `no-clear-match`. **Q5 was added because of this** |
| Empty answers, hair only, all "Not sure" | `needs-more-answers`; no season |
| Every answer neutral | `no-clear-match`; Cool Summer, Light Summer and Warm Spring offered to compare. **No default** |
| Warm Autumn answers with 5 contradicting cool answers | Hue conflict of 0.51 flagged. The result follows the majority, with alternatives |
| Black hair and dark brown eyes, with low contrast and muted, or high contrast and bright, answers | Soft Autumn or Soft Summer, or Clear Spring or Clear Winter. Dark features alone **do not** force a Deep season |
| Answer order reversed | Identical output |
| Quick path with hair and eyes both "Not sure" | Nobody is excluded: 9 `ok`, 1 `tie`, 2 `no-clear-match` |
| Soft Autumn answers with olive undertone | Still Soft Autumn; hue comes from the other questions |
| Every quick combination (28,160; first prototype, before Q5 was added) | 50% `ok`, 6% `tie`, 28% `no-clear-match`, 17% `needs-more-answers`. All 12 seasons occur as primary |

## 8. Test plan (T4b, Vitest)

1. **All 12 outcomes.** One fixture per season in both quick and
   comprehensive modes. Quick-mode Cool Winter is asserted as the alternative,
   not the primary (see limitation L1). In addition, **non-idealised
   fixtures**: mixed and uncertain answers, partial "Not sure", and different
   overall depths with otherwise similar observations. Their expected results
   are reasoned from the rubric, not tuned to pass.
2. **Missing and incomplete answers.** Empty input; one feature only; all
   "Not sure"; each dimension missing in turn gives the right `missing` list.
3. **Conflicts.** Contradicting hue, chroma and value evidence raises
   `conflict`, gets flagged, and still never defaults.
4. **Ties.** Constructed exact ties return `status: "tie"` with every tied
   season. Swapping the profile order in the data does not change the result.
5. **Boundaries.** Each threshold is tested at the value, just below and just
   above it. Coverage at exactly 0.5.
6. **Repeatability.** The same input gives deep-equal output. Shuffled answer
   order gives the same output. The module has no `Math.random` or `Date`
   (checked statically, as the existing policy tests do).
7. **Plausible alternatives.** Sister and wheel neighbours appear as
   alternatives for boundary personas.
8. **Sensitivity.**
   - Remove each question in turn and record how many fixture results change.
   - Move each threshold by ±20% and each evidence weight class by ±0.2, and
     record the changes.
   - Results are recorded in a document, not asserted as targets.
9. **No silent default.** A property test over the exhaustive quick
   combinations: `primary` is non-null only when `status === "ok"`, and no
   season receives a primary result from inputs with zero chroma and contrast
   evidence.
10. **Data integrity.** Every option has valid dimensions and values. Every
   question has "Not sure". The profiles cover exactly the 12 slugs in
   `paletteDetails`.
11. **Privacy policy test.** `src/lib/assessment` imports no `fetch`, Convex
    or storage APIs.

## 9. Limitations and open questions

- **L1: quick-path resolution.** Seven questions cannot reliably separate
  Cool Winter from Clear Winter, which differ mostly in degree of chroma and
  coolness. Quick results are labelled preliminary, always show alternatives,
  and offer the comprehensive path. I chose not to add weighting to force it.
- **L2: self-report noise.** Undertone and comparison answers depend on
  lighting, screen calibration, make-up, tanning and dye. They are mitigated
  by guidance and "Not sure", not eliminated.
- **L3: on-screen swatches** are approximate. Each comparison question
  suggests checking with fabric or clothing too.
- **L4: olive undertones** are treated as ambiguous: no hue evidence, and a
  flag (section 5.4). People with olive skin rely more on the comparison
  questions.
- **L5: distribution.** Across all quick combinations, the Soft and Clear
  seasons win more often than the True (Warm/Cool) seasons. True seasons need
  consistent hue evidence, as the theory implies. This is not a calibration to
  real-world prevalence, and the product should not claim any.
- **L6: profile values** are a documented interpretation of 12-season theory
  and our own guides, not empirically fitted. Changing them is a reviewed data
  change, versioned through `version`.

**Approved 2026-12-02** with these amendments, all applied above:

- sufficiency is defined by independent evidence and coverage, not by
  physical features;
- Q14 is an observed comparison, not a preference;
- olive is ambiguous;
- synthetic-fixture coverage is separated from real-world accuracy;
- the assessment is not a product-matching algorithm.
