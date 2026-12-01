---
type: Architecture Decision
title: A use case edge label takes the theme's text colour, never its edge's style, and as SVG text sits on one layer of its box, which Material clears
description: Measure use case edge labels as HTML and SVG text as Mermaid draws them
tags: [mermaid, contrast, accessibility, usecase, viewer]
status: accepted
accepted_on: 2026-12-02
enforced_in:
  - src/mermaid/contrast/surfaces/usecase.ts, which colours every use case edge label with primaryTextColor, or on Material with its edge colour as HTML and its label colour as SVG text, and measures it on two layers of edgeLabelBackground as HTML, one as SVG text, and none of Material's cleared SVG box, over each backdrop its edge crosses and over its line
  - src/mermaid/contrast/usecase.test.ts, which checks the layers, the line under them, the ignored edge colour and Material's cleared box against independently computed colours
  - examples/scripts/browser/viewer.test.ts, whose use case edge label fixtures draw a label crossing into a boundary, one inside it over a solid include line, and one over a wide connector with an authored colour, as HTML and as SVG text under the classic, neo and handDrawn looks and the viewer's, default, redux and redux-color themes, and require the modelled colours to equal Chromium's paint on both viewer profiles in both modes
generated: { by: human:maintainer, at: 2026-12-02T00:00:00Z }
---

<!-- GENERATED from SLOP-0057 by okf_render.py. Do not edit; edit the .yml and regenerate. -->

## Relates to

- Extends [SLOP-0056](0056-use-case-labels-are-measured-on-every-backdrop-they-may-reach.md) (the edge labels that record's fixtures left out are now measured and verified as they paint)
- See also [SLOP-0053](0053-material-label-colour-replaces-authored-html-label-colour.md) (Material's label rules reach use case edge labels too, but the edge's authored colour never reaches them to be replaced)
- See also [SLOP-0059](0059-use-case-labels-are-measured-on-what-is-painted-under-and-over-them.md) (use case edge labels are also drawn as SVG text under the deprecated flowchart.htmlLabels setting, which the fixtures now cover)

## Decision

### The lens

#### Given

the model measured every use case edge label on two layers of edgeLabelBackground, the HTML .labelBkg box and paragraph, in its edge's authored colour, and on Material's canvas.
Mermaid 12.4.0 draws an SVG edge label as text over one background rect filled by the usecase stylesheet's .edgeLabel .label rect rule, so a translucent edgeLabelBackground, as on GitHub's default theme, is laid down once, and the line under it shows through.
It sets a relationship's styles on its path alone, so neither an HTML nor an SVG label takes the edge's colour; both take primaryTextColor from the .edgeLabel rule.
Material's .edgeLabel .label rect rule clears the SVG box, so the text sits straight on the edge's backdrops and its line, and its text:not([class]):last-child rule fills that text with its label colour, while its .edgeLabel p rule colours HTML text with its edge colour.
A dashed include or extend line widened under a label in Chromium leaves too few steady pixels to read, so the browser fixture draws its include line solid; the dash changes where the line paints, not its colour


#### We prefer

measuring a use case edge label in the theme's text colour, or Material's colour for its label form, on as many layers of its box as Mermaid paints for that form, over each backdrop its edge crosses and over its line, verified in Chromium in every look and theme the use case stylesheet styles, over keeping the HTML model for SVG text, honouring an authored colour the browser never shows, or leaving the edge labels out of the fixtures

#### Because

GitHub paints an SVG use case label on a box lighter than two layers and Material paints it over the bare line, so the old model measured backdrops no reader sees and missed the ones they do, and a colour the label never shows can pass a label a reader cannot read

#### Unless

a later Mermaid sets a relationship's styles on its label or changes how it backs an edge label, in which case the browser fixtures fail until the model follows

## Consequences

### Pros

- A use case SVG edge label is measured on the box and line a reader sees on both viewer profiles.
- An edge's authored colour no longer passes a label drawn in the theme's text colour.

### Cons

- The browser fixtures read the include line under its label only when drawn solid, so a dashed line's colour under a label is verified through that solid stand-in.
