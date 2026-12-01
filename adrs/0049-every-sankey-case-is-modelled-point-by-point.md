---
type: Architecture Decision
title: Every Sankey diagram that renders is measured point by point, and a circular flow is a Render Failure
description: Measure each Sankey label at every point, and report a circular flow as a Render Failure
tags: [mermaid, contrast, accessibility, sankey]
status: accepted
accepted_on: 2026-12-02
enforced_in:
  - src/mermaid/contrast/surfaces/sankey.ts, which follows Mermaid 12.4.0's d3-sankey layout, finds the Ribbons over each point from their stroked curves, blends them by multiplying each sRGB channel natively or normally under the recipe, interpolates a gradient Ribbon's colour along its run, and reports each label's worst pair over a conservative box around it
  - src/mermaid/analyze.ts, which reports a Sankey diagram whose layout fails, such as a circular flow, as a Render Failure under mermaid/parse-diagram-unparseable
  - examples/scripts/browser/viewer.test.ts, which compares every settled glyph pixel of each Sankey label with the model's paint at that point on both viewer profiles in both modes, and checks that no such pixel reads worse than the reported pair
generated: { by: human:maintainer, at: 2026-12-02T00:00:00Z }
---

<!-- GENERATED from SLOP-0049 by okf_render.py. Do not edit; edit the .yml and regenerate. -->

## Relates to

- Extends [SLOP-0048](0048-mermaid-twelve-four-is-the-supported-engine-and-audit-scope.md) (closes the Sankey cases that record left to issue #53)
- See also [SLOP-0046](0046-viewer-profiles-are-verified-against-browser-paint.md) (the Sankey paint is verified against Chromium on both viewer profiles, pixel by pixel rather than as a set of colours)
- See also [SLOP-0028](0028-unmodelled-styling-is-an-error-never-a-guess.md) (a diagram Mermaid cannot draw is reported as a Render Failure, never scored or passed)

## Decision

### The lens

#### Given

Sankey diagrams were auditable only with a normal-blend themeCSS recipe, explicit opaque node colours and a single colour per Ribbon.
Mermaid's default Ribbons multiply-blend at half opacity and run a gradient from source to target, and Mermaid 12.4.0 still fails to lay out a circular flow, drawing an error instead of the diagram.
A label under a gradient or under crossing Ribbons sees a different backdrop at every pixel, so no single pair describes it

#### We prefer

modelling the paint at every point, the Ribbons over it from Mermaid's own layout, a multiply blend as the per-channel product and a gradient as its interpolated colour, and reporting each label's worst pair over a box around it, verified pixel by pixel against Chromium, over requiring the recipe, enumerating combinations of Ribbons up to a fixed count, or reporting the native default as unauditable.
A circular flow is reported as a Render Failure under the parse diagnostic, over reporting it as unauditable

#### Because

readers see Mermaid's default Sankey paint, so an audit that required a recipe left most Sankey diagrams unmeasured.
A multiply blend and a gradient are both computable from the layout, and the worst point of a label is the contrast its hardest-to-read glyph meets.
A diagram that does not render has no contrast to audit; its reader sees an error, which is what the finding should say

#### Unless

Mermaid changes its Sankey renderer's blend, opacity, gradient or layout, or renders circular flows, in which case the browser test fails until the model follows

## Consequences

### Pros

- Every Sankey diagram that renders is measured on both viewer profiles, with or without the recipe.
- A label under any number of Ribbons is measured, with no fixed limit.
- A label that crosses a node is measured against the node it crosses.
- The browser test proves the model at each glyph pixel, which a comparison of colour sets cannot do for a gradient.

### Cons

- The label box is conservative, an em per character, so a label can be reported for a Ribbon or node just beyond its glyphs.
- A label reports only its worst pair, so a fix that clears it may reveal the next-worst point.
- A node or link colour that is not a CSS colour is modelled as the browser ignores it, which differs by element, so the model follows three browser fallbacks.
