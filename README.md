# Marlowe design system playground

A living `DESIGN.md`. The token file is rendered on the page, and every
component reads the same CSS variables the file describes. Edit a token and
the YAML, the components, the export panel, and the contrast checks update
together.

## What is here

- **Components, all working:** buttons (primary, secondary, ghost, danger,
  loading, disabled, icon), badges, a booking form with inline validation,
  password strength, switches, stepper, search, cards, dashboard widgets
  (clickable week chart, occupancy progress), a sortable and filterable
  table with an empty state, tabs with arrow-key support, a focus-trapping
  modal, four toast kinds, empty and skeleton states.
- **Token editor:** colour swatches, corner radius, spacing unit, type ratio.
  Export as CSS, JSON, or YAML, with copy and download.
- **Accessibility panel:** live contrast ratios for eight token pairs,
  focus-ring demo, measured target sizes, motion state.
- **Controls:** five skins, dark and light, comfortable and compact density,
  full / reduced / off motion. Choices persist in localStorage and respect
  `prefers-color-scheme` and `prefers-reduced-motion` on first visit.

## Variants

| Skin | Voice |
| --- | --- |
| Modern | Warm neutrals, deep green accent, hairline elevation, Onest |
| Tacky | Bubble gloss, dashed outlines, Verdana. A deliberate period parody; contrast and focus rules still apply |
| Brutalist | 3px borders, hard offset shadows, uppercase, Space Mono and Archivo 900 |
| Editorial | Newsreader serif display, paper ground, red for rules and the primary action |
| Terminal | JetBrains Mono everywhere, one phosphor colour, square corners |

Each skin is a token remap plus a small structural layer (border width,
shadow, fonts). Component code never changes between skins.

## Techniques borrowed

From the design lab playbook: getdesign-style `DESIGN.md` with YAML tokens as
the source of truth (the signature move, made interactive), surface ladder
plus hairline elevation instead of shadows, one accent with a written job,
typeui heading roles and a single modular ratio with a live scale visualiser,
do/don't pairs as a toggle that breaks and fixes the component, Operate-mode
pacing (160ms state changes, one easing curve), transform and opacity
animation only.

## How to run

Open `index.html` directly in a browser, or serve the folder:

```sh
python3 -m http.server 8000
# then visit http://localhost:8000
```

No build step. The only network dependency is Google Fonts (Onest, Archivo,
Newsreader, JetBrains Mono, Space Mono); the page stays usable without it.

## Files

- `index.html` the playground
- `css/style.css` tokens, components, skins
- `js/app.js` token state, rendering, interactions (pure helpers exported for Node tests)
- `DESIGN.md` the token file the page renders
- `assets/favicon.svg`
