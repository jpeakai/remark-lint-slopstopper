---
type: Architecture Decision
title: A swimlane edge label is measured as a Label Node on each lane Mermaid stacks between its edge's ends, and one whose edge ends on a lane on everything those lanes hold
description: Swimlane labels follow Mermaid's lane order, lane-ended edges and nested boxes
tags: [mermaid, contrast, accessibility, viewer]
status: accepted
accepted_on: 2026-12-02
enforced_in:
  - src/mermaid/contrast/lane-order.ts, which stacks the lanes as Mermaid 12.4.0's swimlanes/laneOrdering.ts does, as declared or, under automatic lane ordering, by its weighted greedy switch with seeded restarts
  - src/mermaid/contrast/rendered.ts, which measures a swimlane edge label as a Label Node on each lane between its edge's ends in that order, one whose edge ends on a lane also on those lanes' title strips and on every node and box they hold, a handDrawn lane's body in its palette slot's fill or none, and a container nested in a lane as a flowchart subgraph box whose title is measured on it and beneath each of its children
  - src/mermaid/contrast/label-colour.test.ts, which checks the lane order with and without automatic ordering, a label whose edge ends on a lane, a handDrawn lane's body and a nested box's title, its pen and the title seen beneath a child
  - examples/scripts/browser/viewer.test.ts, whose swimlane lane path fixtures draw automatic lane ordering, edges ending on a lane, their own lane or another, and a box nested in a lane, under the classic, neo and handDrawn looks as HTML and as SVG text, and require the modelled colours to equal Chromium's paint on both viewer profiles in both modes, except that a handDrawn HTML label on an edge ending on a lane, and a nested box whose filled children cover its title, need only be named
generated: { by: human:maintainer, at: 2026-12-02T00:00:00Z }
---

<!-- GENERATED from SLOP-0058 by okf_render.py. Do not edit; edit the .yml and regenerate. -->

## Relates to

- Supersedes [SLOP-0055](0055-swimlane-edge-labels-are-label-nodes-in-a-lane.md) (the Label Node model stands; the lane order, lane-ended edges, handDrawn lane bodies and nested boxes it left unverified now follow Chromium's paint)
- See also [SLOP-0046](0046-viewer-profiles-are-verified-against-browser-paint.md) (the swimlane paths are verified against browser paint like every other surface)
- See also [SLOP-0051](0051-a-handdrawn-scribble-is-measured-as-its-flat-pen-colour.md) (a handDrawn lane's body is measured as the flat colour of the pen a palette rule gives its hatching)

## Decision

### The lens

#### Given

Mermaid 12.4.0's swimlane layout draws each edge label as a Label Node, the labelRect shape, through the node label helper: it reads the root htmlLabels alone, carries only the first of the edge's label styles, and sizes no box behind SVG text.
The label is first put in the lane of the edge's target and then on a segment of the routed edge, so a label crossing lanes can land in any lane between its edge's ends, and nodes outside every lane are gathered into a Default Lane drawn first.
Under automatic lane ordering the layout does not leave the lanes in any order: it stacks them by a deterministic greedy switch over the cross-lane edges, with eight restarts seeded from the lanes and edges, so a lane the declared order puts between an edge's ends may lie beyond them.
An edge that ends on a lane itself has no rank, so its label is first put on the node at its other end, or, between two lanes, at the layout's origin, and moves onto its route only where a segment fits it; in Chromium such labels sat on a node, on a lane's title strip and in a lane between the ends.
A handDrawn lane hatches its body with no pen of its own, which a colour theme's palette rule strokes in the slot's fill, and an authored fill reaches only its title strip.
A container nested in a lane is no lane: Mermaid draws it as a flowchart subgraph box, whose title reads the root htmlLabels through the deprecated flowchart.htmlLabels, which casts the neo shadow and which a handDrawn look hatches in clusterBkg or its slot's border colour.
The layout fits that box to its children four units around, with no room for its title, which it draws before them, so in Chromium the title lay beneath its first child, hidden by an opaque fill and tinted by a translucent one


#### We prefer

modelling Mermaid's lane order, automatic ordering included, and measuring a crossing label on each lane between its edge's ends in that order; measuring a label whose edge ends on a lane on those lanes, their title strips and every node and box they hold; measuring a handDrawn lane's body in its slot's fill, or as what lies behind it; and measuring a nested container as a flowchart subgraph box, its title on the box and beneath each of its children.
Each is verified in Chromium with fixtures whose lanes are filled distinctly and whose labels share one colour, so a label landing outside the modelled backdrops, or a backdrop the model names that no label reaches, fails.
We prefer this over measuring a label on every lane whenever lanes are ordered automatically, measuring a label on an edge ending on a lane only on its lanes, or treating a nested box as a lane


#### Because

the lane order is a deterministic function of the diagram that the analysis can reproduce, so measuring every lane names backdrops no label reaches, while a label with no rank lands where only the routed geometry decides, so every backdrop it may reach is one a reader may see it on

#### Unless

Mermaid's swimlane layout changes how it orders lanes, places a label or draws a lane or a nested box, in which case the browser fixtures fail until the model follows

## Consequences

### Pros

- A crossing label under automatic lane ordering is measured only on the lanes Mermaid stacks between its edge's ends.
- A label on an edge that ends on a lane is measured on the node or title strip it may cover, not only on a lane.
- A handDrawn lane's body is measured as its palette hatching, or the page behind it, rather than an authored fill it never shows.
- A box nested in a lane is measured with its flowchart title setting, pen and shadow, and a title its children hide or tint fails.

### Cons

- A label on an edge that ends on a lane is reported against everything in the lanes between its ends, though it paints over one backdrop.
- A nested box's title is reported beneath every child, though only those at the box's top cover it.
- Which child covers a nested box's title depends on the layout, so the exact fixture leaves its children unfilled and the filled one checks only that every painted pair is named.
- A translucent HTML label box over a hatched pen is painted by no other text, so the fixture for a handDrawn HTML label on an edge ending on a lane checks only that every painted pair is named.
