# Marlowe — design system workbench

A fictional design system presented as the instrument you operate it with.
No landing page: you land inside a fixed workbench — a persistent token
rail on the left drives a specimen stage on the right, where one component
family at a time (Foundations, Actions, Forms, Data, Feedback, Access) is
mounted on a measured grid drawn from the spacing token — major lines
only, ruler numerals in the margins, specimens snapped to the unit.
Rules, token consumption and computed contrast verdicts (WCAG + APCA)
are annotated in place, and a failure-first status bar reports the
system on itself. V3: poster sheet titles with giant numerals, pigment
bands instead of equal colour cards, a giant Aa/ratio type specimen,
spring physics on every control, discreet chrome with a conditions
disclosure at every width, and one drag bottom sheet on mobile.

One committed style: Swiss-grid precision. Geist Sans + Geist Mono, deep
green `#0f5c4d` as the single signal, 4px radius, hairlines, tabular
numerals. The chrome is never rethemed by token edits; tokens scope to
the specimen stage only.

## Run it

Static site, no build, no libraries. Open `index.html` from disk or serve
the folder:

```sh
python3 -m http.server 8000
```

Works from `file://` and from the GitHub Pages subpath. Google Fonts is
the only network dependency; the page is usable without it, and the
Foundations sheet is readable with JavaScript off (all sheets stack).

## What's inside

- `index.html` — workbench shell, token rail, six specimen sheets, status
  bar, export drawer. Static specimen content is real markup, so the
  sheets read correctly before any script runs.
- `css/style.css` — fixed chrome (`--c-*`), two `linear()` spring
  tokens, plus specimen components that read stage-scoped tokens only.
  Mobile composition: one drag token bottom sheet carrying the status,
  faded sheet index, table restacked as records.
- `js/marlowe-core.js` — pure token/colour/serializer logic (WCAG +
  APCA, OKLCH nudge-to-AA, DTCG/CSS/JSON/YAML serializers, URL config),
  require-able from Node tests.
- `js/marlowe-engine.js` — state and the single `apply()` path: every
  edit updates stage variables, rail readouts, annotation values,
  contrast verdicts, exports and the status bar together.
- `DESIGN.md` — the written spec; its tokens match the CSS defaults and
  the export defaults by construction.
- `js/marlowe.test.mjs` — Node tests for contrast known values,
  serializers, hex validation and nudge convergence.

## Behaviour worth checking

Edit `primary` in the rail: specimens, pigment bands, annotation
values, exports (CSS/DTCG/JSON/YAML) and verdicts move together; the
chrome does not, and the edited count separates decisions from derived
followers. Set `ink` close to `canvas`: the status bar turns
failure-first and jumps to the offending token; the Access sheet offers
an OKLCH nudge back to AA and colour-vision simulation. Drag the
spacing unit and the grid re-measures under specimens that stay snapped
to it; hover the canvas for a crosshair readout in units. Arm the
inspector (banner + dimension tag, Esc exits), undo with Ctrl/Cmd+Z,
switch sheets with keys 1–6, or copy a configuration link and the whole
setup travels in the URL without scrolling the shell.
