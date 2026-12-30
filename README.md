# Marlowe — design system workbench

A fictional design system presented as the instrument you operate it with.
No landing page: you land inside a fixed workbench — a persistent token
rail on the left drives a specimen stage on the right, where one component
family at a time (Foundations, Actions, Forms, Data, Feedback, Access) is
mounted on a measured grid drawn from the spacing token. Rules, token
consumption and computed contrast verdicts are annotated in place, and a
status bar along the bottom reports the system on itself: tokens edited,
contrast pairs passing, specimen conditions, grid unit, viewport.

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
- `css/style.css` — fixed chrome (`--c-*`) plus specimen components that
  read stage-scoped tokens only. Mobile composition: stage with a token
  bottom sheet, snap-scroll sheet index, table restacked as records.
- `js/marlowe-core.js` — pure token/colour/serializer logic (WCAG
  contrast, nudge-to-AA, URL config), require-able from Node tests.
- `js/marlowe-engine.js` — state and the single `apply()` path: every
  edit updates stage variables, rail readouts, annotation values,
  contrast verdicts, exports and the status bar together.
- `DESIGN.md` — the written spec; its tokens match the CSS defaults and
  the export defaults by construction.
- `js/marlowe.test.mjs` — Node tests for contrast known values,
  serializers, hex validation and nudge convergence.

## Behaviour worth checking

Edit `primary` in the rail: specimens, colour fields, annotation values,
exports and verdicts move together; the chrome does not. Set `ink` close
to `canvas`: the status bar reports the failing pairs and jumps to the
offending token; the Access sheet offers a one-click nudge back to AA.
Drag the spacing unit and the stage grid re-measures under the specimens.
Arm the inspector and select a specimen to see the tokens it consumes.
Copy a configuration link and the whole setup travels in the URL.
