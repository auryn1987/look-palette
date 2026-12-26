# DESIGN.md: Look Palette

The canonical layout and visual design guide for lookpalette.com. Read it
before changing any page or component. It started as the owner's design
brief of 9 December 2026 (with the layout review of the same day) and was
adopted, with the amendments and decisions below, in T14.

Look Palette helps people find and use their seasonal colour palette, and
in time find clothing in those colours. The free assessment supports that;
it isn't the site's only purpose, and visitors who already know their season
must reach it directly. The UI is a quiet, neutral frame: the only saturated
colours on a page should come from the palettes themselves. The site should
read as an approachable editorial and fashion-discovery site, not a
dashboard or a SaaS template.

## Shared visual system

Use the tokens in `src/app/globals.css` on every route. The canvas is warm
off-white (`--color-cream`, #fbfaf8), the header is white
(`--color-paper`), and stone (`--color-ink-soft`, #f1eee8) groups related
content. Charcoal (`--color-ink`, #201e1c) anchors type and primary buttons.
Use thin neutral rules (`--color-line`) and reserve colour for photography,
swatches, focus states and functional feedback.

- Use locally hosted Instrument Serif (SIL OFL 1.1) for the wordmark and
  display headings. Use `.display-title`, `.section-title` and `.card-title`
  by role. Reserve italic for brief emphasis. Never synthesize bold serif.
- Use Inter for all running copy, compact headings, controls, quiz choices,
  labels and hex values. Reading text starts at 16px with 1.65–1.75 leading.
  Compact labels and supplementary values may be 12–14px.
- Primary buttons are charcoal with white type. Secondary actions use
  `.button-outline` or `.text-link`. Use `.field` and `.select` for white
  fields with visible boundaries and keyboard focus. Consent choices always
  have equal visual weight.
- Keep shared navigation sticky, with Find Your Season in the desktop group
  and My palette beside the mobile menu. The footer retains all existing
  destinations and privacy controls.
- Square edges on cards, photography, buttons, fields, notices, dialogs and
  swatches. No raised panels, decorative shadows or hover movement. Native
  choice indicators and sample markers retain their functional shapes.

## Layout principles
1. **Mobile-first.** Design the 375px layout first, then expand. Never just
   stack the desktop layout into one column and call it done.
2. **The key content goes on the first or second screen.** On a palette page
   that's the palette; on a tool page it's the tool; on the quiz it's the
   current question and its Continue button.
3. **Same order on every screen size.** Sections are never rearranged between
   breakpoints. Only density changes (columns, card size, what's shown inline
   vs on tap).
4. **No repeated content.** A heading or paragraph appears once per page (no
   hero intro repeated in the first section).
5. **Never drop valuable content just to shorten a page.** Height
   measurements are diagnostics (see "Checking work"), not limits.
6. **Desktop is its own composition.** Mobile-first doesn't mean desktop is
   the mobile layout made wider: choose the layout type below that suits the
   content and the space (T14.1).

## Page layouts
| Type | Used for | Desktop |
|---|---|---|
| Wide discovery | Season grids, palette guides, future product grids | Shared wide frame with grids grouped by family or content |
| Wide tool | Image colour picker | Shared wide frame for the canvas; controls grouped in one toolbar |
| Centred editorial | FAQ, contact, privacy, terms, blog articles | One centred 720px column (`.editorial`); header (`PageHeader layout="editorial"`) and body share it; text left-aligned |
| Centred task | Quiz questions, forms | Centred 560px (`.measure-task`) |
| Balanced result | Assessment result | Centred 1024px: centred heading, then palette card beside the characteristics (single season) |
| Two-column panel | Shopping waitlist panels | Explanation left, form right; stacked on mobile |

- Text-focused pages never leave a narrow left-aligned column inside the
  wide frame, and never stretch running text across it.
- Between a page header and its content: 24px (mobile) to 32px (desktop) on
  editorial and tool pages.

## Breakpoints and containers
Use one centred frame for the header, footer and wide pages. Both
`.shell` and `.wardrobe-shell` have a 1660px maximum including gutters.
Each gutter is 4% of the viewport, capped at 66.4px and increased for
device safe areas. At 1440px, the logo and wide content start at 57.6px.
Use the same edge for the palette index, guides, tools, analysis, colour
picker, about, blog index and shop. Keep the layout breakpoints at 640px
and 1024px.

Centre narrow columns inside that frame and left-align their contents.
Match the header, body and controls within each step. FAQ, contact, legal
pages, articles and the quiz introduction use `.editorial` (720px).
Quiz questions use `.measure-task` (560px) and the result can expand to
1024px to compare palettes. Below 19rem the main content can use 8px
gutters to accommodate enlarged text.

- Running text is capped at **680px** (`.measure`) on every breakpoint.
- Quiz questions and other single-task flows: one column, max-width **560px**
  (`.measure-task`), centred, on every breakpoint, unless the task needs more
  room (see "Exceptions").
- Vertical rhythm: `.section-space` is 40px top and bottom on mobile, 48px on
  tablet and 64px on desktop. Within a section use 24px (mobile) to 32px
  (desktop) between blocks.

## Cards and nesting
- **At most one level of card on mobile.** No card inside a card. If content
  needs grouping inside a card, use a divider or a heading, not another
  bordered box. Prefer no card at all where a heading and spacing
  group the content well enough.
- `.card`: padding 16px mobile, 24px desktop. Square corners across cards,
  photography, swatches and form fields. No decorative card outlines or
  shadows. Keep focus indicators and functional borders.

## Page headers
Use the shared display scale for all page headers.
- **Homepage (2027):** at most 1660px wide, with 4% gutters and square
  edges. Put both actions before the four equal full-length photos on phones
  and beside them above 56.25rem. Keep Spring, Summer, Autumn, Winter in
  that order. Use one signature colour, one or two neutrals and at most
  one small accent per outfit. Preserve heads, hands, hems and shoes.
- Use closer portraits for the family grid, two across through 66rem and
  four above it. Below 21rem use one column for enlarged text. Align the
  first subtype with its heading and use equal visible gaps with distinct
  44px targets. Each subtype opens its guide. Quick view opens a native
  dialog with 16 swatches, a palette selector and an explicit device save.
- Color Studio samples a 15px square in the original image (1/60 of the
  shorter side for larger uploads). The homepage section links to
  `/tools/color-picker#compare`, which has two modes on one image: Pick
  colors and Compare with my palette. Never put the season in the URL. Compare only
  the 16 guide colours and featured shades using CIEDE2000. Close match
  means at most 4, Similar at most 8, otherwise Not a close match. This
  describes the garment. Never infer the visitor’s season.
- Keep the Journal section hidden. Retain the existing conditional Blog
  link and consent controls. The stone footer uses the header frame. Separate
  the signup, navigation and copyright bands with hairlines. On desktop,
  place the signup copy beside the form, then the wordmark and socials
  beside three top-aligned link columns. On phones, stack the signup and
  wordmark above two left-aligned columns, then socials and copyright.
  Keep Privacy choices opposite the copyright where space permits.
- Use `PageHeader` for standard pages. Include breadcrumbs where useful,
  one H1 and a short introduction. Target height
  ~200px on mobile and ~240px on desktop below the site header; these are
  targets, never fixed heights that could clip text.
  - Use cream for the standard header. Guides use the same header on stone
    with a flat strip of every `bestColors` entry in source order below it.
    The strip is decorative. Keep the labelled swatches on neutral surfaces
    and retain the existing artwork for social sharing.
- Tool pages (quiz, colour picker) use the plain header so the tool is
  visible without scrolling. No full-height decorative heroes on tool pages.
- Pages on the plain header: palette index, tools, seasonal colour analysis,
  FAQ, about, contact, privacy, terms, blog index. The blog article keeps its
  own article header (breadcrumbs, H1, standfirst, date). The newsletter
  landing page uses `PageHero` with a light panel over the artwork. Account
  placeholders, newsletter confirmations and preferences, and shop pages
  use the same display scale within their own content layout.
- Legacy pages (privacy, terms) sit on the page background, not in a card.
  They follow the FAQ: breadcrumbs, H1, introduction, section headings and
  paragraphs share one left edge in the 720px column; numbered sections are
  divided by `--color-line` rules; section headings follow the shared display scale (`.legal-document`). The legacy wrappers' padding, margins
  and spacing `<br>`s are removed when the page is rendered; the legal text is
  never edited for layout.

## Swatch grids
Use `SwatchGrid` for Color Palette, Best Colors, Best Neutrals, Colors to
Avoid and article capsules. The colour picker needs room for editing controls
and uses its own grid. See “Colour picker”.
| Breakpoint | Columns |
|---|---|
| mobile | 4 |
| tablet | 6 |
| desktop | 8 |

- Swatches are 4:3, square-cornered, with a hairline border, on the
  neutral page background, never on a tinted card.
- The hex code sits below each swatch in 12px text, always visible. If a
  future grid has no room for it, reveal it on tap with an accessible
  control; never remove it, and never rely on hover.
- A grid may name each swatch (an editorial capsule's pieces): the name
  sits above the hex code in 14px text; the hex code stays.
- **Colour accuracy:** never change a swatch's colour, saturation or opacity,
  and never overlay it. Not for "avoid" colours, not for hover, not for
  selection.
- **Avoid colours must look different from recommended ones** through their
  surroundings, never the swatches: the section is titled "Colors to Avoid",
  carries an "Avoid" label, a one-line explanation, and sits in a bordered
  panel on a neutral (white) background, apart from the recommended sections.

## Image grids (hair, eyes, metals, gemstones, season cards)
| Breakpoint | Columns |
|---|---|
| mobile | 2 |
| tablet | 3 |
| desktop | 3–4 (3 when the item count divides by 3, otherwise 4) |

- Desktop tiles are the same size in every gallery on a page: a 3-column
  gallery takes the width of three 4-column tiles rather than stretching
  (e.g. 3 metals or 6 gemstones next to 4 eyes and 8 hair colours). Item
  count picks the column count only so rows come out even; if a count would
  leave an awkward layout, choose for balance, not by formula.
- Never 1 image per row on mobile for galleries with more than 3 items.
- Keep each image's full content: the gallery images are square, so the tiles
  are square (`object-cover` crops nothing). Keep the alt text.
- Prefer a two-column grid on mobile over horizontal carousels.
- Season cards (`SeasonCard`, `src/components/season-card.tsx`): 4:5
  portrait, a 5-colour strip and the season name on mobile; the short
  description and "View palette" from tablet up. The name is the card's only
  link, stretched over the whole card (one tab stop, accessible name "View
  the <season> palette"); nothing else inside the card is interactive.
- Season grids: the "Choose your season" picker is one list of all 12 in
  family order (each card names its family), 2 columns on mobile and 3 from
  tablet up, so each row is one family (Spring, Summer, Autumn, Winter);
  never split a family across rows on tablet or desktop. The palette
  index keeps one section per family: its introduction plus its three cards,
  2 columns up to desktop (a 2×2 square, no lone card) and one row of 4 on
  desktop.
- Images show a neutral tint (`bg-stone-100`) while loading.

### Educational image generation and release (T14.7)

- Start with the existing label, the guide description and neighbouring
  examples. Match warmth, depth and clarity in every season sharing the file.
  Use soft daylight, neutral white balance and a quiet background. Leave
  skin texture, individual strands and believable reflections visible.
- For eyes, show one iris with lids and a small catchlight. Avoid a luminous
  ring or a contact-lens effect. For hair, show roots and lengths with
  natural texture and minimal makeup. Distinguish dye ideas from natural
  features. Vary apparent age, skin tone, texture, cut and pose over time.
- Use simple, complete jewellery with a legible finish and stones whose
  colour and shape can be checked against a reference. Keep retailer
  photography separate. Identify AI illustrations near the portraits and
  guide examples. Never present them as customer results.
- Keep square sRGB masters at least 1024px wide for educational details.
  Export AVIF and check the visible name and alt text together.
  For season cards use
  the approved 1024×1280 photo, cropped to 560×700 with about 55px above
  the hair. Center the outfit and keep elbows in frame. Export static AVIF
  widths of 240, 384 and 560px. Check alignment, color and texture at 375px
  and 1440px. Describe clothing and colors in the alt text. Keep the AI
  photo disclosure next to each grid.
- Record source, creator or generator, date, brief, reference permissions,
  edits, reviewer, file hash and all affected paths when available. Retain
  unknown provenance as unknown. Confirm rights before reuse. Review shared
  files and portrait copies explicitly. Verify deployed bytes on ordinary
  and cached requests.

## My palette

- The header opens the palette dialog. Visitors can save or remove a season
  from this dialog, a guide or a result card. Visiting a guide or completing
  the assessment never changes the saved season.
- Store only the season slug on this device. Keep the choice in memory and
  announce the limitation if storage is blocked. Keep it out of analytics,
  shared links, assessment progress and newsletter submissions.

## Palette page order
Same order at every size:
1. Plain page header on stone with the Best Colors strip, season name and a 25–35 word introduction to the
   season's defining colours and overall look (`src/lib/data/paletteIntros.ts`,
   US English like the rest of the site's copy). It must not repeat the
   Palette Description; the header grows to fit it, but the palette still
   starts on the first screen at 320×568. Measure the first painted swatch.
   From the assessment, keep the attribution, Retake and Dismiss together.
   The "About this result" disclosure contains the approved disclaimer in
   full.
2. **Color Palette** with the size selector and shortcuts to Best Colors,
   Neutrals, Avoid and Save. Share, download and My palette controls follow
   the selected grid. The guide PNG contains every selected colour in display order.
   Shared links still open the default guide without answers or size data.
3. Best Colors
4. Best Neutrals
5. Colors to Avoid
6. Palette Description (once, capped at 680px)
7. Skin range, hair, eyes, metals, gemstones
8. Related reading: up to three article cards about the season, the most
   specific first (published articles only in production).
9. "Shop your palette" panel, only where the shop is enabled (preview
   builds until shopping launches): heading, one line, and a primary
   "Shop {season}" button. Then the newsletter panel, if enabled.

## Quiz
- **Seasonal colour analysis page:** the header, then the two pathway cards
  (self-assessment first on this page, "I know my season" beside or below
  it), then the full season list. Each start action appears once.
- **Intro** (`/tools/seasonal-color-analysis/quiz`): the plain page header,
  "Before you start" with its instructions, then Quick (primary) and Full
  start buttons, on the first screen at 375×812.
- **Once the quiz starts,** the page header gives way to a compact one
  (title and "I already know my season") and the progress bar ("Question 3
  of 7"). "Save progress on this device" sits below the step.
- Questions are a centred 560px column (`.measure-task`). Answers are
  full-width rows at least 56px tall: a small swatch (48×32), the label and
  the radio mark; two columns of rows from tablet up. The radio input covers
  its whole row, so keyboard focus scrolls the full row into view.
- Questions that compare colour sets (Set A / Set B) keep large swatches
  and stay side by side, even on a phone (see "Exceptions").
- Back / Continue (`.quiz-actions`): a sticky bottom bar on phones held
  upright (width ≥ 19rem and < 640px, height ≥ 27.5rem). Continue is primary.
  Elsewhere it's a row under the answers. "Choose an answer to continue"
  appears inside the bar, above Continue, so it is always on screen.
- Moving between steps scrolls the new step into view below the site
  header (only if needed; instant with reduced motion) and focuses its
  heading. Set A / Set B questions show "Color comparison N"; questions that
  build on the previous one get a display-only context line
  (`questionContext`, `season-quiz/copy.ts`).
- **Result:** on the page background, a centred 1024px composition on
  desktop. The result heading is the page's H1 (the compact header goes).
  A single suggestion reads "YOUR SUGGESTED SEASON / Light Summer / A
  preliminary result based on your 7 answers." (quick), with its card beside
  "Your characteristics" on desktop; other quick results carry a
  "Preliminary result" label. Explanations say what they compare: people's
  coloring (the assessment) or the palettes (the comparison). Its card: an even
  5-column preview of the 10 best colours and first 5 neutrals (exact
  values, square corners, no labels), the one-line summary, then "Explore your
  palette" (accessible name adds the season) as the one primary button, and
  Copy link, Download PNG and Save as my palette as quiet text buttons. Several suggestions (tie,
  no clear match) use the same card with the season as its heading and an
  outline "Explore this palette", so "Continue to the full assessment" stays
  the one primary action. "Browse all 12 seasons" sits with Back and Start
  over; the compact header drops "I already know my season" on the result.

- Tied results explain the main palette difference above the preview cards.
  The quiz PNG retains the ten best colours and five neutrals in that preview.

## Colour picker
- The tool starts directly under the plain page header. On phones, Upload
  takes the first row and Format and Reset share the next when space permits.
- Upload image is the primary button; Format is a compact labelled select;
  Reset is a text button, in the same toolbar group, `aria-disabled` while
  there is nothing to clear. Copy shows "Copied …" or, if the browser blocks
  the clipboard, the value (or palette) selected to copy by hand. Remove and
  Reset announce what changed and keep focus on a useful control. Picked colours: 2 / 3 / 4 columns, each painted
  with the exact sampled value.
- A file the browser can't open as an image gets a message, never an empty
  frame. Images never leave the browser.

## Sticky and fixed controls
- An open mobile menu keeps focus within the visible header. Dismissing it
  restores focus to the toggle. Entering the desktop layout closes the menu,
  releases the scroll lock and focuses the desktop assessment link.
- Respect safe areas (`env(safe-area-inset-bottom)`) and mobile browser
  chrome; never cover the last item of the content: make the bar sticky
  within the content it belongs to (it then rests below the last item), and
  set `scroll-padding` so keyboard focus is never hidden behind it or the
  site header (the quiz does both, `globals.css`).
- Don't make a bar sticky on short landscape screens, where it would take
  too much of the height.
- Must not conflict with the sticky site header, the mobile menu or the
  consent banner.
- The viewport is `viewport-fit=cover` (`src/app/layout.tsx`): `.shell` pads
  by the left/right insets, and bottom-fixed UI (quiz bar, consent banner)
  by `env(safe-area-inset-bottom)`. Real-iPhone checks: `docs/TESTING.md`.

## Email signup
- Show at most one shopping signup per page. Pages with their own
  in-page shopping-updates form (home, `/tools/seasonal-color-analysis`)
  leave out the footer form. The analysis page links to its form under
  Explore; the homepage form is directly above the footer and needs no link.
  Every other page keeps
  the footer form (`FooterSignup`, `src/components/footer-signup.tsx`, lists
  those pages and anchors). Anchors account for the sticky header
  (`scroll-mt-*`).
- The T13 newsletter stays unlaunched and is not part of this pattern
  (`docs/NEWSLETTER.md`).
- **Open decision for the newsletter launch:** in preview builds a palette
  guide shows the newsletter signup *and* the footer shopping waitlist (two
  lists, two purposes). Production shows only the waitlist. Before the
  newsletter launches, decide how the two are presented together (e.g. the
  footer links to the guide's form, or one form offering both lists with
  separate consent); merging consent or lists is a product decision.

## Interactive elements and accessibility
- Tap targets at least 44×44px for standalone controls, navigation links,
  inline "View the … palette →" links, footer links and social icons. Add
  padding, not bigger text or icons.
- One primary action per task, except equal consent choices. Secondary actions are outline buttons;
  destructive or reset actions are text buttons.
- Native selects use `.select` (44px control with its own chevron, 16px text on
  phones so iOS doesn't zoom): Safari ignores `min-height` on the default
  control. Form controls are 16px on phones.
- "Skip to content" is the first Tab stop after the consent banner.
- The consent banner stays compact on phones: Reject all and Accept all side
  by side, equal in size and style.
- Footer links and social icons have 44px targets (`layout.spec.ts` checks
  controls on the main templates at 375 and 1440px).
- No hover-only interactions; anything shown on hover must also work on tap
  and keyboard.
- Visible focus on every control. Accessible contrast (WCAG 2.2 AA) for text,
  controls, indicators and focus rings.
- One H1 per page, headings in order, landmarks and labels intact, meaningful
  alt text. Layouts must work with text enlarged to 200%.
- Avoid layout shift and unnecessary animation.

## Don'ts
- No horizontal page scroll (horizontal scroll rows inside a section are fine
  and should snap).
- No side-by-side text columns below 768px.
- No full-height decorative heroes on tool pages.

## Exceptions
A component may depart from these rules when its function or accessibility
needs it. Record each exception here:
- **Enlarged browser text** below 19rem of available viewport width uses
  two columns for labelled swatches and one for season cards, result
  comparisons and picked colours. The closed header and quiz actions scroll
  with the page. The two Set A / Set B choices stay together. Standard
  phone layouts retain their usual column counts, except for the homepage
  family grid, which goes to one column below 21rem.
- **Skin range:** a single row of the season's skin-tone swatches (5 per row
  on every breakpoint), read as one strip rather than a palette.
- **Quiz comparison questions:** Set A / Set B keep large swatch cards, side
  by side on every screen; the comparison needs the larger colour area.
- **Colour picker canvas:** the image keeps its own aspect ratio and may use
  the full content width.

## Checking work
After any UI change, screenshot the changed pages at **375×812** and
**1440×900** (`node scripts/layout-audit.mjs`, see `docs/TESTING.md`) and
check:
- Is the key content (see Layout principles) visible on the first or second
  screen at 375px?
- Is the mobile page much more than ~2× the desktop height? If so, find out
  why; it's a diagnostic, not a limit.
- Is any card nested inside another card on mobile?
- Do all swatch and image grids follow the column tables above?
- Any horizontal overflow, clipped text or hidden focus?

## Deferred work
- Responsive images (`srcset`) for gallery and card images.
- Full-screen colour comparisons for the quiz's mirror test.
- Remembering the palette-size choice.
- Shareable personal results (links currently go to the palette guide).
- HEIC uploads in the colour picker.
- Undo for colour-picker Reset.
- A slimmer site header on short landscape screens.
