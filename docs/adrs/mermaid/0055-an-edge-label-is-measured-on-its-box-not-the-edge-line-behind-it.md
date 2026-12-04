# SLOP-0055: An edge label is measured on its box, not on the edge line behind it

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-04 |
| **Summary** | A translucent edge label box is scored over each backdrop the edge crosses; the edge line showing through it is never a backdrop |
| **Tags** | mermaid, contrast, accessibility |
| **Relates to** | See also [SLOP-0054](0054-a-host-default-surface-passes-within-five-percent-of-its-target.md) (with the line excluded, SVG labels pass at the full target, so fewer labels need the tolerance)<br>See also [SLOP-0048](0048-flowchart-labels-sit-on-the-backdrop-their-shape-paints.md) (a label is measured on what its own box paints) |
| **Enforced in** | src/mermaid/contrast/rendered.ts, whose labelSurfaces scores each label box over the backdrops alone |

## Decision

### The lens

#### Given

Mermaid centres an edge label on its own edge, and a translucent label box, as SVG labels draw at 50%, lets the line show through.
The line is one stroke, a few pixels wide, under part of the label.
Scoring the label against the line failed every translucent box, the only boxes that blend with the host page in both modes.

#### We prefer

measuring an edge label on its box over each backdrop, over also measuring it on the edge line behind it

#### Because

bleed-through of the edge line is acceptable to readers: the text stays readable on the box around it, and the line is the label's own edge

#### Unless

a label is drawn on another diagram element's line, or a line wide enough to fill the label box; then that stroke is a backdrop again

## Consequences

### Pros

- SVG labels on Mermaid's own themes pass at 4.5:1 in flowchart and state diagrams, with no colour stated.
- The box a reader sees around the text decides the score.

### Cons

- A glyph crossed by the line sits on the line colour for a few pixels, and that is not scored.
