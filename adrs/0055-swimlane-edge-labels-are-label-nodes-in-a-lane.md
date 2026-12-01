---
type: Architecture Decision
title: A swimlane edge label is measured as the Label Node Mermaid draws, on every lane between its edge's ends
description: Swimlane edge labels are modelled as Label Nodes and verified in Chromium on both viewer profiles
tags: [mermaid, contrast, accessibility, viewer]
status: superseded
accepted_on: 2026-12-02
enforced_in:
  - src/mermaid/contrast/rendered.ts, which measures a swimlane edge label through the node's htmlLabels setting and its first link style alone, with no box behind SVG text, on each lane between its edge's ends and over its line, and puts the nodes outside every lane in the Default Lane Mermaid adds
  - src/mermaid/contrast/analysis.ts, which hands a swimlane's layout data to the model with that Default Lane
  - src/mermaid/contrast/label-colour.test.ts, which checks the setting, the link style, the missing box and the lanes a crossing label is measured on, on both viewer profiles
  - examples/scripts/browser/viewer.test.ts, whose swimlane authored fixtures draw a label in its own lane, a crossing label that lands in the lane it leaves and one that lands in the lane it enters, and labels from a node outside every lane that land in the Default Lane, the lane between and the lane beyond, under the classic and neo looks as HTML and as SVG text, and require the modelled colours to equal Chromium's paint on both viewer profiles in both modes
generated: { by: human:maintainer, at: 2026-12-02T00:00:00Z }
---

<!-- GENERATED from SLOP-0055 by okf_render.py. Do not edit; edit the .yml and regenerate. -->

## Relates to

- Superseded by [SLOP-0058](0058-swimlane-labels-are-measured-on-the-lanes-mermaid-stacks-between-their-ends.md) (the Label Node model stands, and the lane order, lane-ended edges, handDrawn lane bodies and nested boxes now follow Chromium's paint)
- Extends [SLOP-0053](0053-material-label-colour-replaces-authored-html-label-colour.md) (the swimlane edge labels its authored fixtures left out follow the Label Colour Precedence as Label Nodes)
- See also [SLOP-0046](0046-viewer-profiles-are-verified-against-browser-paint.md) (the swimlane edge labels are verified against browser paint like every other surface)

## Decision

### The lens

#### Given

the model measured a swimlane edge label as a flowchart edge label: through the edge's htmlLabels setting, which falls back to the deprecated flowchart.htmlLabels, every link style colour, a half-opacity box behind SVG text, and every container the edge crosses, the page included.
Mermaid 12.4.0's swimlane layout instead draws each edge label as a Label Node, the labelRect shape, through the node label helper.
It reads the root htmlLabels alone, carries only the first of the edge's label styles, inlined without an !important of Mermaid's own, and sizes no box behind SVG text, so the text sits straight on its lane, where Material keeps an authored fill and otherwise paints its label colour.
The layout first puts the label in the lane of the edge's target, then anchors it to a segment of the routed edge, inside whichever lane that segment runs through, so a label crossing lanes can land in any lane between the edge's ends and its line runs under it.
Nodes outside every lane are gathered into a Default Lane, declared after the others and so drawn first, filled from the next palette slot, where the model had put them on the page


#### We prefer

modelling the swimlane edge label as a Label Node, measured on every lane between its edge's ends and over its line, and a node outside every lane in the Default Lane, verified in Chromium with crossing labels that land in the lane they leave, the lane they enter and a lane between, over measuring it as a flowchart edge label, guessing the target lane, or reporting a crossing label as unauditable

#### Because

the lane a crossing label lands in depends on the routed geometry and measured text, which a static analysis cannot reproduce, while every lane between the ends is a backdrop the label may sit on, so measuring each one never passes a label a reader cannot read

#### Unless

Mermaid's swimlane layout changes how it draws or places an edge label, in which case the browser fixtures fail until the model follows

## Consequences

### Pros

- A swimlane SVG edge label is measured on its lane, as it paints, instead of on a box it never draws.
- The deprecated flowchart.htmlLabels no longer turns a swimlane edge label into SVG text in the model.
- A link style that sets colour after another property no longer passes a colour the label never shows.
- A node outside every lane is measured on the Default Lane it sits in.

### Cons

- A label crossing lanes is reported against every lane between its edge's ends, though it paints over one.
- With automatic lane ordering any lane may fall between the ends, so such a label is measured on every lane.
