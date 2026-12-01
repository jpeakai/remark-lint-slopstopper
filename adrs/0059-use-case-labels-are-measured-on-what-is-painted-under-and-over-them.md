---
type: Architecture Decision
title: A use case label is measured on every backdrop painted under the glyphs a bound may reach, through every shape painted over them, and a short SVG label by its ink in the faces its viewer may draw
description: Measure use case labels on what is painted under and over them, short SVG ones by their ink
tags: [mermaid, contrast, accessibility, usecase, viewer]
status: accepted
accepted_on: 2026-12-02
enforced_in:
  - src/mermaid/contrast/surfaces/text-extent.ts, which holds the faces a theme's font stack may draw in, Arial's bounding Liberation Sans, and each printable character's advance and ink in them
  - src/mermaid/contrast/surfaces/usecase-geometry.ts, which bounds a short SVG label's ink in every face its font stack may draw it in, and every other label's glyphs with the widest-advance table, about the body Mermaid sizes from them
  - src/mermaid/contrast/surfaces/usecase.ts, which measures each use case label on its body, a wide outline it may cross, the backdrop and SVG shadow past its body and, past the clearance, every backdrop painted before it but those placed wholly before it, and through the paint of every shape painted after it that does not hide it
  - examples/scripts/browser/usecase.test.ts, which requires every glyph's ink inside the model's bound in the default and redux themes, the short labels it names inside their bodies, a label leaving its body only where the model allows, the run past the laid-out box within the model's, and every boundary and other shape beyond the clearance
  - examples/scripts/browser/viewer.test.ts, whose overflow fixtures require the modelled pairs to equal Chromium's paint on both viewer profiles in both modes, over SVG shadow strips sampled at four device pixels to a unit, actor glyphs, a wide edge, filled arrowheads, notes and JSON tables painted over the label, and short labels in every theme, and whose bounded fixture requires every pair painted beside every shape to be one the model names
generated: { by: human:maintainer, at: 2026-12-02T00:00:00Z }
---

<!-- GENERATED from SLOP-0059 by okf_render.py. Do not edit; edit the .yml and regenerate. -->

## Relates to

- Supersedes [SLOP-0056](0056-use-case-labels-are-measured-on-every-backdrop-they-may-reach.md) (a shape painted after a use case label covers it rather than lies under it, a short SVG label is bounded by its ink in its viewer's faces, and every backdrop that record bounded is now proven exactly)
- Extends [SLOP-0050](0050-venn-text-is-measured-on-every-region-it-may-reach.md) (the widest-advance table still bounds every use case label but a short SVG one whose font stack names its faces)
- See also [SLOP-0057](0057-use-case-edge-labels-take-no-edge-style.md) (the use case edge labels that record measures are also drawn as SVG text under the deprecated flowchart.htmlLabels setting)

## Decision

### The lens

#### Given

Mermaid 12.4.0 lays out and draws a use case label as SLOP-0056 records: an SVG label of an ellipse or rectangle starts at the body's centre, so one wider than half its body runs past its edge, and the layout keeps other shapes a clearance from its box.
It paints every boundary, then every edge, its label and its filled arrowhead, then each shape in the diagram's order, actors, use cases, notes and JSON tables, each label with its shape.
A shape painted after a label lies over its glyphs: an opaque fill hides them, and a translucent fill or an SVG shadow tints both the glyphs and what lies beneath.
An SVG label draws an authored <br> as text, an SVG stereotype wraps at the wrapping width, and an SVG note's text inherits the note's own fill.
GitHub draws an SVG label in its theme's font stack, which names Trebuchet MS, Verdana and Arial, or a web font no viewer loads and Arial; every viewer has Arial or the metric-compatible Liberation Sans.
Material sets its own font on the label.
Mermaid centres a line's box, the face's ascent and descent each rounded to a whole unit, on the body and draws its baseline an em below its top, so a short label's ink sits well inside the line the widest-advance table bounds.
A 4-unit SVG shadow strip holds a steady colour only one or two device pixels wide at one device pixel to a unit, so whether a glyph is read there depends on where it falls


#### We prefer

measuring each use case label on its body; on a wide outline at least 4 units across where its bound may cross the inner edge; on the backdrop behind the body and a rectangle's SVG shadow where the bound may leave the body; and, where the bound may run past the laid-out box by more than the clearance, on the page and every backdrop painted before the label but those of shapes placed wholly before the node along its run, and through the paint of every later shape that does not hide it, as its glyphs and the backdrops beneath tinted alike.
A single-line SVG label no wider than the minimum width in every face its viewer may draw it in is bounded by each character's ink in each of those faces, from the line's start; every other label by the widest-advance table.
The browser fixtures sample a shadow strip at four device pixels to a unit, reading a backdrop steady over a CSS pixel as before.
We prefer this over naming every shape the diagram paints as a backdrop, bounding every label in any font, or requiring the pairs over a shadow strip only to be named


#### Because

a reader sees a label only where nothing opaque is painted over it, and a short label that every face the viewer may draw stays inside its body is never seen on the boundary, so the old bound reported pairs no reader sees on GitHub's redux themes, while one that bounds every face's ink is still never smaller than what is drawn; and a strip sampled at four device pixels to a unit holds several steady columns wherever it falls, so its pairs are proven rather than named

#### Unless

a viewer draws a use case label in a font its theme's stack does not name, or a later Mermaid changes its paint order, its label anchor or the line box it centres, in which case the geometry and viewer tests fail until the model follows

## Consequences

### Pros

- A short SVG label such as "Track parcel" is no longer measured on a boundary it never reaches on GitHub's redux themes.
- A note or JSON table beside an overflowing label hides or tints it as Chromium paints it, rather than being measured under it.
- An SVG note's text is measured in its own fill, which it cannot be read on.
- Every backdrop SLOP-0056 bounded, shadow strips included, is proven equal to Chromium's paint on both viewer profiles in both modes.

### Cons

- A viewer that draws Trebuchet MS, Verdana or Arial in another font, or a stack naming a font with no face, falls back to the widest-advance bound, which may still report a short label on its boundary.
- A magnified fixture takes four times as many pixels per side to compare, so each takes several seconds longer.
- A blurred CSS drop shadow past a shape's edge is still not measured, as it holds no steady colour.
