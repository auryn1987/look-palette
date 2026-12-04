# Assessment swatch specification

Status: **approved 2026-12-02 as a provisional educational design** for the
first public release. Version `2026-12-02.1` (`SWATCH_VERSION` in
`src/lib/assessment/swatches.ts`). The colours are unchanged for this release.
No claim is made that these comparisons have been validated against
real-world outcomes.

![Swatch sheet](images/swatch-spec.png)

The sheet above is rendered directly from the token file, so it shows exactly
what the quiz displays. Swatches are presentation only: changing them never
changes scoring. `tests/assessment/swatches.test.ts` enforces the rules in
this document.

## Principles

1. **Isolate one dimension where possible.** Comparison swatches are defined
   in OKLCH, a perceptually uniform colour space with lightness L (0–1),
   chroma C and hue h. In the seven *single-channel* comparisons, everything
   except the tested channel is identical. The three *practical*
   comparisons necessarily vary more than one channel (see the next section).
   The tests check that each OKLCH value renders to its stored hex (±1 per
   sRGB channel) and is inside the sRGB gamut, so no colour gets clipped.
2. **Don't give the answer away.** Comparisons are labelled only "Set A" and
   "Set B", and every comparison asks the same neutral question ("Which set
   makes your skin look clearer and more even?"). The words warm, cool,
   bright, muted, light and deep never appear in a comparison (a browser test
   checks this). The side that would score warm, bright, deep or high
   contrast is Set A in 5 of the 10 comparisons, so position carries no
   meaning.
3. **Cover more than one hue.** Each three-colour set spans a red/pink, a
   blue and a green, so a hue preference doesn't masquerade as a
   chroma or depth signal.
4. **Inclusive illustrations.** Undertone examples are shown at three depths
   (light, medium, deep) for every undertone. Contrast and overall depth use
   abstract greys, so neither is tied to any skin depth.

## Comparison types

**Single-channel comparisons** vary exactly one OKLCH channel. Their
`varies` value is `h`, `l` or `c`, and the tests check that the other two
channels match exactly.

| Question | Varies | Dimension tested |
|---|---|---|
| `warm_cool_set` | hue (h) | hue |
| `bright_muted_set` | chroma (C) | chroma |
| `light_deep_set` | lightness (L) | value |
| `black_vs_soft_dark` | lightness (L), both neutral (C 0) | contrast |
| `followup_hue` | hue (h) | hue |
| `followup_value` | lightness (L) | value |
| `followup_chroma` | chroma (C) | chroma |

**Practical comparisons** reproduce real-world tests that can't be reduced
to one channel. Their `varies` value is `lc`, and the isolation test skips
them deliberately.

| Question | What differs | Why it can't be single-channel |
|---|---|---|
| `white_vs_cream` | L (1 vs 0.96) and C (0 vs 0.025); hue appears only in cream | Cream *is* a slightly darker, slightly yellowed white, and a neutral white has no hue to match |
| `metal_comparison` | C (0.12 vs 0) and L (0.78 vs 0.80); hue appears only in gold | Silver is achromatic, gold is not. On screen this is a reminder only, and the question asks for real items held against the skin |
| `followup_contrast` | L across the outfit (0 and 1 vs 0.48 and 0.62), C 0 vs 0.02 | It tests the *spread* of lightness within an outfit, not a single colour |

Results from practical comparisons are no more or less trusted than the
others. Each has the same evidence weight as any direct comparison, and the
scoring was not changed.

## Comparison pairs

| Question | Tests | Set A | Set B | Matched | Why these colours |
|---|---|---|---|---|---|
| `warm_cool_set` | hue | Warm: coral `#E2805E` (L0.70 C0.13 h40), camel `#AE936F` (0.68/0.06/75), moss green `#748A4C` (0.60/0.09/125) | Cool: rose `#DF7A9B` (h0), blue-grey `#809BBD` (h255), teal green `#319287` (h185) | L and C per pair | Classic warm/cool counterparts, shifted towards yellow vs towards blue at equal lightness and saturation |
| `bright_muted_set` | chroma | Muted: brick `#A06A64` (L0.58 C0.07 h27), dusty blue `#5E738F` (0.55/0.05/255), sage `#6B8971` (0.60/0.05/150) | Bright: clear red `#D33B36` (C0.19), cobalt `#2971C6` (C0.15), clear green `#25984D` (C0.15) | L and h per pair | Same colour, about 3× the chroma. Hues are neutral in temperature |
| `light_deep_set` | value | Deep: rose `#683F4C` (L0.42), blue `#384F68`, green `#345644` | Light: pale pink `#F4C1CF` (L0.86), pale blue `#B9D4F1`, pale green `#B6DCC6` | C and h per pair | The same low-chroma colours at the light and deep ends |
| `black_vs_soft_dark` | contrast | Charcoal `#3A3A3A` (L0.35) | Pure black `#000000` | C 0 | Isolates the depth of the darkest neutral. Chocolate was dropped because it would add warmth |
| `white_vs_cream` | hue (chroma secondary) | Cream `#F8F1DF` (L0.96 C0.025 h90) | Pure white `#FFFFFF` | — | A cream must be slightly darker and more saturated than white; the difference is kept minimal |
| `metal_comparison` | hue | Gold tone `#D7B355` (L0.78 C0.12 h88) | Silver tone `#BEBEBE` (L0.80) | L approx. | On screen this is a reminder only. The question asks the user to hold real items |
| `followup_hue` | hue | Rose pink `#F0AFC2` (L0.82 C0.08 h0) | Peach pink `#EFB696` (h50) | L, C | A second, subtler warm/cool pair |
| `followup_value` | value | Pastel blue `#BCD3F2` (L0.86) | Navy `#23364F` (L0.33) | C, h | A second depth pair, in a single hue |
| `followup_chroma` | chroma | Clear teal `#0F9293` (C0.10) | Dusty teal `#648888` (C0.04) | L, h | A second chroma pair, in a hue not used above |
| `followup_contrast` | contrast | Tonal: taupe `#655C52`, light taupe `#8E8479` (L0.48/0.62, C0.02) | Black `#000000` and white `#FFFFFF` | — | A tonal outfit against maximum contrast |

`saturated_colours` shows cobalt `#1F4FCC`, fuchsia `#DE1994` and emerald
`#179765` with the question. This is a single observation, not a pair.

Two adjustments were made for gamut: emerald (C 0.15 → 0.13) and clear teal
(C 0.11 → 0.10) were reduced so they fit in sRGB without clipping.

## Illustrative swatches

Hair, eye, undertone, contrast and depth swatches are **representative
examples to help people recognise options**, not measurements. They have no
OKLCH constraint, and the option text always carries the meaning.

## Lighting and screen limitations

The quiz now says this directly. Each comparison's help text says fabric in
natural daylight is best and that on-screen colours are approximate, and a
note under every comparison repeats it.

- Screens differ in calibration, brightness, colour profile, night-shift and
  dark-mode filters. The same hex can look noticeably different on two phones.
- A screen held near the face shines light rather than reflecting it, so it
  behaves unlike fabric. Every comparison's help text asks for daylight,
  no makeup, and fabric where possible.
- Ambient light (warm indoor bulbs, coloured walls) shifts perceived
  undertone.
- These limits are why results say "suggested season" and show the approved
  disclaimer, and why there is a "No visible difference" option and a
  "Not sure" option on every comparison.

## Accessibility

- **No colour-only information.** Every option has a text label. Every
  swatch also has a plain-language description generated from its colour
  (`describeColor` in `src/lib/color-description.ts`), e.g. "Set A: Coral:
  light orange-red; Camel: light brown; Moss green: medium, soft
  yellow-green". Descriptions are always in the option's accessible name.
  Sighted visitors can show them with "Describe colors in words"; it is off by
  default, so the visible "Set A/Set B" labels stay neutral. Descriptions
  never use an answer's words (warm, cool, bright, muted, clear, dusty), which
  `tests/color-description.test.ts` enforces. They are presentation only and
  do not affect scoring.
- **Colour-vision deficiency.** The red/green-based comparisons (warm/cool,
  bright/muted) may be hard to judge with protan or deutan vision. The light
  vs deep pair, the black/white pair and the "Not sure" option keep the
  assessment usable, and the result explains which dimensions had limited
  information.
- Swatches sit inside cards with text labels that meet WCAG AA contrast (an
  axe check runs in the browser tests). The swatches themselves are
  decorative (`aria-hidden`).
- Options are native radio buttons: arrow keys move between options, Space
  selects, and there are visible focus outlines.

## Changing swatches

Change values only through `swatches.ts`, bump `SWATCH_VERSION`, run
`npm test` (gamut and isolation checks), and regenerate the sheet with
`npm run swatches:sheet`. Swatch changes must never be paired with scoring-weight
changes made to improve how results look.
