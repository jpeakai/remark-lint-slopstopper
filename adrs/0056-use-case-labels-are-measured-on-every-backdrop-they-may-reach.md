---
type: Architecture Decision
title: A use case label is measured on every backdrop a bound on its glyphs may reach, its body, a wide outline, a shadow, its boundary and, past the layout's clearance, anything not placed wholly before it
description: Measure each use case label on every backdrop a bound on its glyphs may reach
tags: [mermaid, contrast, accessibility, usecase]
status: superseded
accepted_on: 2026-12-02
enforced_in:
  - src/mermaid/contrast/surfaces/usecase-geometry.ts, which bounds each use case label's glyphs about its body from its text, label form, look, fonts, wrapping width and minimum width, decides whether they may leave the body or its wide outline's inner edge, how far they may run past the laid-out box, and which shapes Mermaid's layout places wholly before the node
  - src/mermaid/contrast/surfaces/text-extent.ts, whose widest-advance bound from SLOP-0050 the use case bound reuses
  - src/mermaid/contrast/surfaces/usecase.ts, which measures each use case label on its body, a wide outline it may cross, the backdrop and SVG shadow past its body, and, past the clearance, every backdrop the diagram paints but those placed wholly before it
  - src/mermaid/contrast/look.ts, whose cast gives the colour an SVG drop shadow paints past a shape's edge
  - examples/scripts/browser/usecase.test.ts, which requires every drawn glyph inside the model's bound, a label leaving its body only where the model allows, the run past the laid-out box within the model's, and every boundary and other shape beyond the clearance, for HTML and SVG labels in both looks
  - examples/scripts/browser/viewer.test.ts, whose overflow fixtures require the modelled pairs to equal Chromium's paint on both viewer profiles in both modes for ellipse, rectangle and business use cases with HTML and SVG labels in both looks, and whose bounded fixtures require every pair painted across a neo shadow, or beside every shape, to be one the model names
generated: { by: human:maintainer, at: 2026-12-02T00:00:00Z }
---

<!-- GENERATED from SLOP-0056 by okf_render.py. Do not edit; edit the .yml and regenerate. -->

## Relates to

- Superseded by [SLOP-0059](0059-use-case-labels-are-measured-on-what-is-painted-under-and-over-them.md) (a shape painted after the label covers it rather than lies under it, short SVG labels are bounded by their ink in their viewer's faces, and every backdrop is proven exactly)
- Extended by [SLOP-0057](0057-use-case-edge-labels-take-no-edge-style.md) (use case edge labels, which its fixtures left out, are measured as Mermaid draws them as HTML and as SVG text)
- Extends [SLOP-0050](0050-venn-text-is-measured-on-every-region-it-may-reach.md) (the glyph-width bound Venn text is measured with now bounds use case labels too)
- See also [SLOP-0053](0053-material-label-colour-replaces-authored-html-label-colour.md) (the SVG use case labels that record left undrawn wider than their shape are now drawn by the overflow fixtures)

## Decision

### The lens

#### Given

Mermaid 12.4.0 centres an HTML use case label in its body and sizes the body from it, so the label leaves an ellipse only at the corners of a tall block, onto the box around it.
An SVG label of an ellipse or rectangle starts at the body's centre and runs right, while the body is sized for it as if centred, so any SVG label wider than half its body runs past the body's edge.
A business use case's SVG label is placed by its width in the root font but drawn in the smaller use case font, so it stays inside.
The layout sizes each node from everything it draws, label included, centred on the body, so a label runs past that box by half as far as past the body; a boundary sits 24 units past each box inside it, and dagre places other shapes at least half its rank or node spacing away.
In a left-to-right layout every shape an edge path leads from is ranked, and placed, wholly left of a node, and right to left every shape it leads to; a boundary no edge crosses is laid out across the diagram's direction.
A neo shape under a redux theme casts a hard four-unit SVG shadow past its edge; other neo themes cast a blurred CSS shadow with no steady colour.
Glyph widths depend on the viewer's fonts, and the layout's placement of other shapes on sizes the analysis cannot measure


#### We prefer

bounding each use case label's glyphs with the widest-advance table, against the body Mermaid sizes from the same bound, and measuring the label on its body; on a wide outline at least 4 units across where the bound may cross its inner edge; on the backdrop behind the body and a rectangle's SVG shadow where the bound may leave the body; and, where the bound may run past the laid-out box by more than the clearance, on the page and every backdrop the diagram paints but the shapes, edges and boundaries placed wholly before the node along the label's run.
The clearance is the boundary's inset of 24, or half the tightest configured spacing, less one.
We prefer this over measuring a use case label only on its body, measuring every label on every backdrop, or reporting overflowing use case labels as unauditable


#### Because

an SVG use case label often runs onto its boundary and sometimes onto the page, which measuring it on its body alone passes silently, while a bound that is never smaller than the drawn glyphs never misses a backdrop a reader sees and the layout's own guarantees keep the backdrops it names to those the label can reach

#### Unless

a later Mermaid changes how a use case label is anchored, how a node is sized for layout or how far the layout keeps shapes apart, in which case the geometry test fails until the model follows

## Consequences

### Pros

- An SVG use case label that runs onto its boundary, a wide outline, a shadow or the page is measured on what a reader sees there.
- A label that stays within the clearance is measured only on its body and the backdrop behind it, not on every shape in the diagram.
- SVG labels of use case ellipses and rectangles are measured in the svg root's textColor, which they inherit, rather than primaryTextColor.

### Cons

- The bound exceeds most drawn labels, so a label near its body's edge may be measured on the backdrop behind it, and one near the clearance on every shape not placed before it.
- A font wider than the table's, by more than a tenth, or a bold weight, can draw past the bound.
- A blurred CSS drop shadow past a shape's edge is not measured, as it holds no steady colour.
- The thin edge of a neo boundary's or rectangle's SVG shadow may hold no steady colour a glyph pixel can be read on, so the browser tests require those pairs only to be named, not painted.
