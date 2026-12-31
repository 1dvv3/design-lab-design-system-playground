---
name: Marlowe
version: 3.0.0
mode: light
colors:
  canvas: "#fafaf7"
  surface: "#fdfdfb"
  surface-2: "#ecece6"
  ink: "#1a1c1a"
  ink-muted: "#565a54"
  hairline: "#d8d8d0"
  primary: "#0f5c4d"
  on-primary: "#ffffff"
  primary-hover: "#004438"
  focus: "#0f5c4d"
  success: "#177245"
  warning: "#8a5200"
  danger: "#b3261e"
rounded: { sm: "2px", md: "4px", lg: "6px" }
spacing: { unit: "8px" }
typography: { family: "Geist Sans", mono: "Geist Mono", ratio: 1.20, base: "16px" }
motion:
  spring: "linear() sampled, zeta ~0.5 — press, pop, switch"
  spring-soft: "linear() sampled, zeta ~0.8 — panels, sheets, modal"
---

# Marlowe design system

Marlowe is a fictional system presented as a working instrument: a fixed
token rail drives a specimen stage, one component family per sheet, on a
measured grid drawn from the spacing token itself. There is one style —
Swiss-grid precision: flush-left grotesk, hairlines as the only ornament,
tabular numerals, square-ish corners, one signal colour. V3 makes the
precision claim checkable: specimens snap to the grid they sit on, the
grid carries ruler numerals, type goes poster-scale where a specimen
earns it, and every control moves like a physical part.

The page chrome (top bar, rail, status bar, export drawer) is fixed and
is never rethemed by a token edit. Specimen tokens are scoped to the
stage, so a bad edit can break a specimen but never the controls used to
fix it. The status bar is failure-first: passing pairs and the grid unit
sit quietly at the right; a failure expands to the left with a jump to
the offending token.

## Rules, with reasons

- **Tokens name a job, not a hue.** `primary` survives a rebrand; `green`
  does not. No component hard-codes a colour.
- **Derived tokens are labelled derived.** `primary-hover` is
  `oklch(from primary, l − 0.08)` and `focus` follows `primary`; the
  edited count counts decisions, then says "+2 derived".
- **One filled button per view, named for its object.** If two actions
  look primary, neither is. Danger is outlined until hover or focus
  fills it — hierarchy without colour alone.
- **Semantic colour always carries words.** Status is never colour
  alone; the Access sheet simulates deuteranopia, protanopia and
  greyscale on the stage to prove it.
- **A hairline or a lift, never both.** Hairlines structure what sits in
  the page; shadow is reserved for what floats above it (modal, toasts).
- **Errors are a summary plus inline words.** Submit shows an error
  summary, focus moves to it, its links jump to fields, and the same
  message sits next to each field. Entered values are never cleared.
  Dates are DD/MM/YYYY fields, never a locale roulette wheel.
- **A modal is for irreversible actions only.** Everything else is a
  toast or inline text. Toasts carry a kind word, not colour alone.
- **Numbers align and carry their value in text.** Tabular numerals
  everywhere; chart bars print their counts; a progress bar's number is
  the data, the bar is the illustration.
- **Narrow screens get records, not sideways scroll.** Below 640px the
  table restacks: guest as title, total right-aligned, status as words.
  One bottom bar only — the token sheet handle carries the status.
- **Weight stops at 600.** Hierarchy is size, space and the grid. Sheet
  titles and the type specimen use the expressive register (76px
  titles, giant Aa, the ratio as a numeral); specimens stay productive.
- **The grid is honest.** Major lines only (every 4 units), ruler
  numerals in the margin bands, specimens snapped to multiples of the
  spacing unit — probe-asserted, not asserted in prose.
- **Contrast is computed, not claimed.** The pairs the specimens
  actually render are judged live with WCAG ratio and APCA Lc beside
  it (body text 4.5:1, large text and controls 3:1). Nudge-to-AA
  searches OKLCH lightness with hue and chroma locked and shows
  before/after. The target-size report measures the chrome too — the
  instrument audits itself first (≥40px desktop, ≥44px touch).
- **Motion is physics or nothing.** Two spring tokens sampled to CSS
  `linear()`: `--spring` (press/pop) and `--spring-soft`
  (panels/sheets). Colour and mode changes are cuts, never a grey
  crossfade. Reduced-motion and Motion=off remove all movement.
- **Radius argues back.** Specimens cap visual radius at 16px; past
  that the readout says so instead of turning toasts into lozenges.

## Defaults

Light tokens are in the front matter above. Dark specimen defaults:
canvas `#14120f`, surface `#1d1a16`, surface-2 `#28231d`, ink `#f2ede3`,
ink-muted `#beb4a2`, hairline `#3a342b`, primary/focus `#57c7a8`,
on-primary `#05231b`, primary-hover `#73e1c1`, success `#5fc98b`,
warning `#e0a63f`, danger `#ff8a80`. Every default pair passes AA in
both modes, asserted by the test suite. In dark mode the specimen
canvas bleeds to the stage edges; annotations stay on paper below.

Geometry: radius 4px (sm 2, lg 6), spacing unit 8px, type ratio 1.20.
Density (comfortable/compact), specimen mode (light/dark) and motion
(full/reduced/off) are conditions of the stage, not alternative styles.
Conditions are reachable at every width: a disclosure in the top bar,
or inside the token sheet on narrow screens — no dead zone.

## Export and configuration

The export drawer emits the live tokens as CSS variables, DTCG
(`$value`/`$type` with OKLCH colour objects and hex fallback), JSON or
YAML — the same names and defaults as this file, edited lines
highlighted. A configuration link encodes edited tokens in the URL
query (`?c=…`); the sheet stays in the hash, and loading one never
scrolls the shell. Undo (Ctrl/Cmd+Z) walks token history back; Reset
is one undoable step.
