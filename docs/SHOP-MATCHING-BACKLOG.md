# Shop matching — improvement backlog

Status: open, 2026-12-14. Owner: Look Palette.

Since T15.3 the matching engine (`src/lib/shop/colour-match.ts`) only
**suggests** seasons to a human reviewer (see `SHOP-ARCHITECTURE.md`,
"Curation"). Improving it makes reviewing faster and suggestions more useful;
it does not change who decides. Nothing here is scheduled. Each item needs
approval and evidence before it ships.

The weaknesses below come from the private T15.2 validation, in which an owner
judged real colourways blind before seeing the engine's output. Its detailed
results are kept private and are not reproduced here.

## Weaknesses

| # | Weakness | What happens | Direction to explore |
| --- | --- | --- | --- |
| 1 | **Pale and soft colours overmatch** | Light, low-chroma colours (pale limes, dusty pinks, soft beiges) pass for many seasons at once, including seasons a person would rule out. | Weight hue and warmth more heavily at low chroma; tighten the near-neutral band; require the nearest swatch to agree on lightness *and* temperature. |
| 2 | **Reds and pinks cross the warm/cool line** | Some warm reds are suggested for cool seasons and some cool pinks for warm ones. | A warmth check for the red–pink hue range relative to the palette's reds, not only the nearest swatch; review the 8° hue tolerance there. |
| 3 | **Blues are under-covered** | Navy, mid and muted blues, and some light blues, often match no season, although people readily assign them. | Add owner-approved blue references (as part of a reviewed garment reference set), checked on a holdout set before use. |
| 4 | **Neutral handling** | Dark navies, charcoals and browns are treated as near-neutrals and matched mostly by lightness and tint, so very dark colours bunch into a few seasons while others get none. | Revisit the chroma cut-off between "neutral" and "colour" and the tint weighting, especially for dark blues and browns. |
| 5 | **Provider colour readings split one dye into shades** | Light and shadow on a single colour can produce two clusters, so a solid garment is judged as two colours. A simple same-hue merge was tried in T15.2 and made suggestions *worse*, so it was **not** adopted. | Any merge rule must beat the current behaviour on a holdout set. Consider using only the main cluster for suggestions on garments a reviewer marked solid. |
| 6 | **Wrong or mixed imagery** | A provider image can show another colourway, or several garments. The colour reading is then wrong, however good the matcher. | Already handled by human confirmation of imagery and colour. Cheap warning signals for reviewers: image alt text that contradicts the colour name, a missing sticker image, no dominant colour. |

Extended garment references (`garment-references.ts`) stay **off** in the
shop: in T15.2 they did not make suggestions more reliable overall.

## Evaluation rules for any change

Seasonal suitability is subjective and neighbouring seasons overlap, so
numbers must be read with that in mind (see "Product and engineering
philosophy" in `IMPLEMENTATION-PLAN.md`).

1. **Hold out.** Tune on one set of reviewed colourways and report results
   on a separate set that wasn't used for tuning. Don't tune only against the
   colourways reviewed in T15.2.
2. **Judge blind.** Reviewers assign seasons before seeing engine output.
3. **Measure the reference, too.** Have the same colourways judged twice, or
   by two people, to estimate how consistent human labels are. Don't expect
   the engine to beat that ceiling.
4. **Allow for season overlap.** Alongside exact agreement, report agreement
   that treats sister and wheel-neighbour seasons as near misses, and report
   any warm/cool or light/deep reversals separately: those are the costly
   errors.
5. **Separate measurement errors from matcher errors.** Exclude colourways
   whose imagery or colour reading a reviewer rejected, and count them
   separately.
6. **Change one thing at a time,** with the before and after on the holdout
   set, and pin the result in a test so later changes are deliberate.
7. **Keep results private** unless the owner approves publishing them.

Threshold changes and new reference sets need the owner's approval with that
evidence.
