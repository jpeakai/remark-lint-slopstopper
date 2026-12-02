# SLOP-0051: A handDrawn scribble is measured as the flat colour of its pen, and the handDrawn look is audited in every family it reaches

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-02 |
| **Summary** | Text over rough.js hatching is measured against the hatch pen's colour, as for a classic fill |
| **Tags** | mermaid, contrast, accessibility, viewer |
| **Relates to** | Extends [SLOP-0048](0048-mermaid-twelve-four-is-the-supported-engine-and-audit-scope.md) (the handDrawn look, left unmodelled there until issue #55, joins the audit)<br>See also [SLOP-0046](0046-viewer-profiles-are-verified-against-browser-paint.md) (the pen model is verified against Chromium's paint for both viewer profiles)<br>See also [SLOP-0028](0028-unmodelled-styling-is-an-error-never-a-guess.md) (the look is modelled rather than reported, and the pen is the colour the browser paints, not a guess)<br>See also [SLOP-0058](0058-swimlane-labels-are-measured-on-the-lanes-mermaid-stacks-between-their-ends.md) (a handDrawn lane's body is measured as the flat colour of the pen a palette rule gives its hatching) |
| **Enforced in** | src/mermaid/contrast/analysis.ts, which no longer reports the handDrawn look as unmodelled<br>src/mermaid/contrast/look.ts, whose isHandDrawn and slotPen give each adapter the look and a colour theme's container pen<br>the surface adapters under src/mermaid/contrast/, which take each handDrawn shape's pen from the colour rough.js is given and the stylesheet rules that restroke it, for flowchart, swimlane, agentflow, class, state, ER, requirement, use case, kanban, Venn and ishikawa diagrams<br>examples/scripts/browser/viewer.test.ts, which draws every in-scope family fixture and every translucent fixture in the handDrawn look on both viewer profiles in both modes, reads each backdrop under a pen only on a pixel wholly covered by the lines of every pen that reaches it, never in a hatch gap, on a pen seen through one or on the slivers a stylesheet fill paints between a translucent pen's lines, requires those pen pixels and the text painted over them to equal the modelled pair within the existing tolerance, and requires pens exactly in the families the look hatches |

## Decision

### The lens

#### Given

the handDrawn look fills each shape with randomised rough.js hatching, lines stroked in a pen with gaps between them, so there is no single colour behind its text.
The look reaches flowchart, swimlane, agentflow, class, state, ER, requirement, use case, kanban, C4, Venn and ishikawa diagrams and was reported as unauditable in all of them.
The maintainer chose the model for issue #55

#### We prefer

measuring text over the flat colour of each scribble's pen, the hatch stroke colour rough.js is given after the stylesheet rules that reach a rough.js path, composited over what lies behind it exactly as a classic fill is, over averaging the hatch with its gaps, measuring against the gaps, or reporting the look as unauditable

#### Because

the pen is the colour a reader sees the shape drawn in, and the glyphs sit on its lines as much as between them, so the pen is the contrast the shape gives its text.
The model stays one colour per surface, as every other look's is, and Chromium's paint of the pen pixels confirms it family by family

#### Unless

the maintainer decides the gaps must count, or a later Mermaid changes what rough.js is given or which rules restroke it, in which case the browser test fails until the model follows

## Consequences

### Pros

- Diagrams in the handDrawn look are audited on both viewer profiles instead of being reported as unauditable.
- Material's node and cluster rules, which select a node or a rect, are shown not to reach a rough.js pen, so a handDrawn node keeps its theme colour on a Material site.
- A colour theme's container rule restrokes a container's pen in its border colour, and the audit measures that paint.

### Cons

- Text partly over hatch gaps reads against a mix of pen and backdrop that the pen alone does not describe; the gaps are not measured.
- A pen whose hatch path a stylesheet rule also fills keeps only its stroke colour, though the filled slivers between its lines show too.
- The browser test identifies a pen by rough.js's drawing order, the hatch path before its outline, so it is tied to that order.
- Two translucent pens stacked in one shape, as a double circle's, are measured one over the other, though their parallel lines rarely coincide on the page, so the browser test samples a double circle with an opaque pen.
