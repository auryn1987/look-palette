# Shop Your Palette — garment colour matching

Status: prototype design, 2026-12-05. Code: `src/lib/shop/colour-match.ts`.

> **Since T15.3 (2026-12-14) the engine only suggests seasons to a human
> reviewer.** It no longer decides what the shop shows: a person's approval
> does (`SHOP-ARCHITECTURE.md`, "Curation"). Known weaknesses and the rules
> for evaluating changes are in `SHOP-MATCHING-BACKLOG.md`.
Tests: `tests/shop-colour-match.test.ts`, `tests/shop-catalogue.test.ts`.

This document explains how Look Palette decides whether a **specific colour
variant of a garment** belongs to a seasonal palette. It is a deterministic
palette-proximity check. It does not claim scientific accuracy, and it is not
a model of how a colour will look on a person.

## 1. What is matched, and what is not

| Concept | Type | Used for matching? |
| --- | --- | --- |
| Product identity (title, brand, category) | `Product` | **No.** A title like "Rust-Stitch Cardigan" says nothing about the colourway shown. |
| Colour variant (one purchasable colourway) | `ProductVariant` | It is the unit that gets matched. |
| Merchant colour name ("Sage", "Oatmeal") | `ProductVariant.merchantColourName` | **No.** Shown to visitors; never matched. The same name means different colours at different retailers. |
| Actual colour (measured hex values + coverage) | `ColourEvidence` | **Yes.** The only input. |
| Seasonal suitability | `VariantMatch` | Output, computed on our side; never fetched or stored by a provider. |
| Merchant offer, price, stock | `Offer` | **No.** Applied *after* matching, only to decide which matching variant to show (it must be in stock). |
| Affiliate destination | `Offer.destination` | **No.** |

A product appears in a season's results only if **one of its own variants**
is recommended, and the card shows **that** variant. Siblings, the parent
product and the title never contribute.

### Colour evidence

Each variant carries a list of colours with a **coverage** share (0–1) of the
garment's visible surface, plus a source:

- `curated` — a person compared the garment with reference swatches and recorded hex values;
- `merchant-hex` — the merchant's own swatch value;
- `name-only` — only a colour name is known. **Never matched**; status `needs-review`.

How evidence is produced for live products is an open question that depends
on Channel3's permissions (image analysis, derived data; see
`CHANNEL3-READINESS.md`). Until those are answered in writing, the plan is
manual curation of a small catalogue.

## 2. Reference colours

Each season's references are its canonical palette from the palette guides
(`getSeasonPalette`): 10 `bestColors`, 5 `bestNeutrals` and 10 `worstColors`.
Nothing is copied from, or shared with, the assessment's person profiles. The
module must not import `src/lib/assessment` (enforced by a test).

## 3. Algorithm (per colour)

All colours are converted with the existing `hexToOklch` (OKLab/OKLCH).
Distances are Euclidean OKLab distances ×100 (≈1 is a just-noticeable
difference), rounded to 0.1 so results are identical on every platform.

| Step | Rule | Current value | Reason shown when it fails |
| --- | --- | --- | --- |
| Neutral? | OKLCH chroma below | `0.04` | — |
| Candidate swatches | Neutrals → only near-neutral swatches. Chromatic → all colours and neutrals. | | "has no neutral like …" |
| Nearest swatch | Smallest distance; ties go to the earlier swatch | | |
| **Lightness** | L must lie within the palette's own L range ± | `0.05` | "Lighter/Darker than any colour in the … palette." |
| **Chroma ceiling** | C must not exceed the palette's most vivid swatch + | `0.03` | "More vivid than any colour in the … palette." |
| **Avoid list** | Must be closer to a best swatch than to any worst colour | | "Closer to …, a colour … avoids, than to its best colours." |
| **Warmth (hue)** | If both the colour and its nearest swatch have C ≥ `0.08`, hue gap ≤ | `8°` | "A different hue from the nearest … colour, …" |
| **Warmth (neutrals)** | If both tints have C ≥ `0.008`, hue gap ≤ 90° (same lean) | | "Its tint leans the opposite way to the nearest … neutral, …" |
| **Chroma match** | Chromatic: \|C − C(nearest)\| ≤ | `0.04` | "More vivid/More muted than the nearest … colour, …" |
| **Distance** | Nearest distance ≤ `good` | `6` | "Not close to any … colour (nearest is …)." |
| Tier | All counted colours ≤ `close` → "Close palette match", else "In your palette" | `3.5` | |

Between neutrals, tint differences (a, b) are weighted ×2 in the distance,
because a faint tint is what separates a warm grey from a cool one.

### Warmth

There is deliberately **no garment-level "warm" or "cool" label**. Those labels
are a major source of false positives (a "warm red" that is really a
blue-red). Warmth is judged *relative to the nearest swatch*: by hue for vivid
colours, and by tint direction for neutrals.

### Neutrals

Black, white, greys, beiges, and most navies and browns have low chroma. They
are matched only against the palette's near-neutral swatches, with tint
weighted up. Pure greys (C < 0.008) have no tint and are judged on lightness
and distance alone.

### Multi-colour garments

Colours are sorted by coverage:

- **Main** — the largest share. If it covers less than **40 %**, the garment
  (a busy print or colour-block) goes to `needs-review`. A person must judge it.
- **Significant** — any other colour covering at least **15 %**. It must also match.
- **Ignored** — under 15 % (buttons, trims, piping). Not checked, and the
  reasons say so ("Small details under 15 % of the garment were not checked").

A variant is **recommended only if every main and significant colour
matches**. Its distance is the coverage-weighted mean.

## 4. Explainable output

Every decision carries reasons in plain language, generated with the
existing `describeColor()`. For example:

- `Close to light grey with a hint of yellow in the Warm Autumn neutrals.`
- `Black (30%): Darker than any colour in the Light Spring palette.`
- `Only the colour name "Seasonal Sage" is known; names are not used for matching.`

The product page shows the garment colour, its nearest palette swatch, and
the caveat "A colour guide, not a guarantee: screens, lighting and fabrics
change how colours look."

## 5. Calibration (2026-12-05)

The thresholds were chosen by checking each season's 15 reference swatches
against every other season's. The table shows the mean number of another
season's swatches that a season accepts:

| Version | Mean cross-acceptance (of 15) | Warm Spring ← Cool Winter | Light Spring ← Deep Winter |
| --- | --- | --- | --- |
| Distance ≤ 10 only | ~8 | 0 | 2 |
| + tint weighting, chroma match, distance ≤ 6 | 3.6 | 0 | 0 |
| + hue and tint-direction rules (current) | **2.8** | **0** | **0** |

Sister and neighbouring seasons still share swatches (for example Light
Summer and Cool Summer share 8–10), as they do in the 12-season system.
Opposite seasons share 0–1. A test pins these numbers, so any threshold change
is deliberate.

## 6. Known false positives (it says "yes" wrongly)

1. **Near-identical swatches in the palette data.** Several palettes contain
   almost the same creams, off-whites and soft blues. For example, Soft
   Summer's `#eae9d4` accepts Clear Spring's `#f1e6c9`, and Warm Autumn's
   `#48afbc` accepts Cool Summer's `#5daecd`. That is a data question, not
   something to fix in the algorithm.
2. **Near-black and dark neutrals.** Deep Autumn's darkest neutral is close to
   black, so black garments match Deep Autumn.
3. **The measured colour is only as good as the evidence.** One hex value
   cannot capture heathered, textured, sheen or two-tone fabrics. A
   merchant's swatch hex is often a photo crop, affected by lighting.
4. **Coverage estimates.** A print recorded as 60 % main colour that is really
   40 % passes when it should go to review.
5. **Thresholds near a boundary.** A colour 5.9 from a swatch passes and 6.1
   fails. Visitors may see two near-identical garments treated differently.
6. **Palettes are not people.** A colour can be in the palette and still
   look wrong on someone. The UI must never promise a result.

## 7. Known false negatives (it says "no" wrongly)

The palette guides' 15 reference swatches are **sparse for garments**:

- **Navy is not matched for any Winter.** Their dark blues are vivid
  (`#101c6a`) and their neutrals are black and grey.
- **Rust and olive are not matched for Warm Autumn.** Its best colours are
  fairly vivid reds, oranges, yellow, green and teal.

Both are pinned in tests as known limitations.

**Recommendation:** add an owner-reviewed *extended garment reference set*
per season, for example 30–40 swatches including the classic neutrals, kept
separate from the palette guides' display swatches. It needs a decision before
the matcher is used on live products.

## 8. What would make it better (not done)

- An extended reference set, as above.
- A review queue for `needs-review` variants (prints, name-only).
- Periodic re-review of evidence (`reviewedAt`).
- A labelled set of real garments, judged by people, to measure precision and
  recall. Thresholds should be re-tuned on it rather than on palette swatches.
