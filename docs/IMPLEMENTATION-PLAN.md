# Look Palette v1.0 implementation plan

Last updated: 2026-12-02.

## Product direction

**Look Palette's primary product is seasonal colour-based fashion discovery and
shopping recommendations.** The free 12-season self-assessment is a supporting
feature for visitors who don't yet know their season.

Architecture principles:

1. **Two entry paths, equal standing.**
   - *I know my season*: pick one of the 12 seasons and go straight to its
     palette guide (and, later, shopping). No quiz, account or email needed.
   - *Help me find my season*: the free assessment, which ends on the same
     season pages.
2. **The 12 seasons are shared foundational data.** Palette guides, the
   assessment and the future shopping engine all read one season module
   (identity, slug, characteristics, swatches, neutrals). Nothing about a
   season is defined only inside the quiz.
3. **The assessment is an independent, reusable module.** It is pure TypeScript
   with no UI, network or storage dependencies, and it outputs a season slug.
   Downstream features consume a slug and never depend on how it was chosen.
4. **Shopping never depends on the quiz or on an account.** A season slug,
   chosen or suggested, is the only input.
5. **Cost control.** The assessment runs entirely in the browser, with no AI
   or paid APIs. Photo analysis stays disabled.
6. **Quiz complexity is capped.** It must not compete with the shopping
   roadmap for effort. See the scope limits in `SEASONAL-ASSESSMENT-SPEC.md`.

## Milestones

| # | Task | Status | PR |
|---|---|---|---|
| T0 | Safety baseline: preview isolation, CI, analytics gating | Merged | #1 |
| — | Security: Next.js 16.4.6 / React 19.2.9 | Merged | #2 |
| T1 | Correct unsupported About claims | Merged | #3 |
| T2 | Remove the public photo-analysis API | Merged | #4 |
| T3 | Playwright browser-testing foundation | Draft PR | #5 |
| T4 | Assessment rubric and scoring engine | **Spec for review** (this PR); engine after rubric approval | — |
| T5 | Entry paths and interactive assessment UI | Not started | — |
| T6 | Results, season comparison and sharing | Not started | — |
| Next | Seasonal product matching (Channel3) | Gated on separate approval | — |

Each task is its own draft PR. Nothing merges or deploys to production without
explicit approval for that step.

### T4: assessment rubric and scoring engine (revised)

T4 is split into two reviewable steps:

- **T4a: specification (this PR).** Gap analysis of the existing 8 questions,
  the scoring rubric, the 12 season profiles, the question framework and the
  decision rules. Docs only.
- **T4b: engine (after approval).**
  - `src/lib/seasons/` is the shared 12-season identity and profile module,
    built from existing palette data.
  - `src/lib/assessment/` holds the question bank (data), scoring and
    explanation, as pure functions.
  - Vitest tests: all 12 outcomes, missing, uncertain and conflicting
    answers, ties, boundaries, determinism, and no default season.
  - The dormant `seasonal-analysis-tool.tsx` is not wired up. It is deleted
    in T5 when the new UI replaces it.

### T5: entry paths and assessment UI

- `/seasons` (or similar) offers "I know my season" (a 12-season picker) and
  "Help me find my season".
- Quick (7 questions) and comprehensive (14 questions, with up to 3 adaptive
  follow-ups) assessment flows using the T4 engine.
- Includes visual swatch comparisons, "Not sure" on every question,
  keyboard and mobile accessibility, and optional `localStorage` progress
  only.
- Playwright coverage, using the T3 foundation.
- Replaces the dormant tool and the "Join early access" framing on
  `/tools/seasonal-color-analysis` (the copy change needs approval).

### T6: results, comparison and sharing

- Shows the primary suggestion and alternatives, an explanation, and the
  characteristic summary (warm/cool, light/deep, soft/bright, contrast).
- Shows swatches, neutrals and combinations, with links to the existing guides.
- Neighbouring-season comparison.
- Share links carry the season slug only (e.g. `/palettes/soft-summer?from=assessment`),
  never answers.
- Optional client-side palette image download.

### Next major capability: seasonal shopping

Seasonal product matching, curated recommendations and capsule wardrobes are
the long-term differentiators. The Channel3 integration is planned next, but it
is **independently gated** on permissions and approval. No shopping work
starts as part of T3–T6.

Before affiliate shopping launches, evaluate moving off the Vercel Hobby plan
(it is non-commercial).

## Open product decisions

1. **The v1.1A photo analysis milestone** (`docs/DEPLOYMENT.md`) conflicts with
   "no AI or server-side image inference". Proposal: retire it, or redefine it
   as optional in-browser colour sampling with no upload. The endpoint stays
   disabled either way.
2. The URL for the season picker and assessment, and whether
   `/tools/seasonal-color-analysis` keeps its URL (better for SEO) or
   redirects.
3. Whether the "Get Early Access" email capture stays once the assessment is
   live. It must remain optional.
