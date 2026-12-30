---
name: Marlowe
version: 2.0.0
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
  primary-hover: "#0b463b"
  focus: "#0f5c4d"
  success: "#177245"
  warning: "#8a5200"
  danger: "#b3261e"
rounded: { sm: "2px", md: "4px", lg: "6px" }
spacing: { unit: "8px" }
typography: { family: "Geist Sans", mono: "Geist Mono", ratio: 1.20, base: "16px" }
---

# Marlowe design system

Marlowe is a fictional system presented as a working instrument: a fixed
token rail drives a specimen stage, one component family per sheet, on a
measured grid drawn from the spacing token itself. There is one style —
Swiss-grid precision: flush-left grotesk, hairlines as the only ornament,
tabular numerals, square-ish corners, one signal colour.

The page chrome (top bar, rail, status bar, export drawer) is fixed and is
never rethemed by a token edit. Specimen tokens are scoped to the stage, so
a bad edit can break a specimen but never the controls used to fix it. A
live status readout reports edited-token count and computed contrast
verdicts at all times.

## Rules, with reasons

- **Tokens name a job, not a hue.** `primary` survives a rebrand; `green`
  does not. No component hard-codes a colour.
- **One filled button per view, named for its object.** If two actions look
  primary, neither is.
- **Semantic colour always carries words.** Status is never colour alone;
  eight percent of men cannot separate a green dot from an amber one.
- **A hairline or a lift, never both.** Hairlines structure what sits in
  the page; shadow is reserved for what floats above it (modal, toasts).
- **Errors sit next to their field, in words,** and entered values are
  never cleared. A generic summary plus red outlines is a broken state,
  demonstrated as such on the Forms sheet.
- **A modal is for irreversible actions only.** Everything else is a toast
  or inline text. Interruptions are a budget.
- **Numbers align and carry their value in text.** A progress bar is the
  illustration; the number is the data.
- **Narrow screens get records, not sideways scroll.** Below 640px the
  table specimen restacks into labelled records.
- **Weight stops at 600.** Hierarchy is size, space and the grid.
- **Contrast is computed, not claimed.** Eight token pairs are judged live
  (body text 4.5:1, large text and controls 3:1); a failing pair offers a
  bounded nudge-to-AA that preserves hue and shows before/after.

## Defaults

Light tokens are in the front matter above. Dark specimen defaults:
canvas `#14120f`, surface `#1d1a16`, surface-2 `#28231d`, ink `#f2ede3`,
ink-muted `#beb4a2`, hairline `#3a342b`, primary/focus `#57c7a8`,
on-primary `#05231b`, primary-hover `#7ad6bc`, success `#5fc98b`,
warning `#e0a63f`, danger `#ff8a80`. Every default pair passes AA in both
modes, asserted by the test suite.

Geometry: radius 4px (sm 2, lg 6), spacing unit 8px, type ratio 1.20.
Density (comfortable/compact), specimen mode (light/dark) and motion
(full/reduced/off) are conditions of the stage, not alternative styles.

## Export and configuration

The export drawer emits the live tokens as CSS variables, JSON or YAML —
the same names and defaults as this file. A configuration link encodes
edited tokens in the URL query (`?c=…`); the sheet stays in the hash.
