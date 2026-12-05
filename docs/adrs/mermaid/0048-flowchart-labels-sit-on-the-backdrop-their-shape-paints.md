# SLOP-0048: A flowchart label is measured on the backdrop its shape paints under it, and a shape that drops its label measures no text

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-02 |
| **Summary** | Each flowchart shape's Label Backdrop is modelled and verified in Chromium |
| **Tags** | mermaid, contrast, accessibility, viewer |
| **Relates to** | Extends [SLOP-0044](0044-mermaid-twelve-four-is-the-supported-engine-and-audit-scope.md) (the per-family appearance modelled for Mermaid 12.4 now covers each flowchart shape's paint under its label)<br>See also [SLOP-0042](0042-viewer-profiles-are-verified-against-browser-paint.md) (the shape backdrops are verified against browser paint like every other surface)<br>See also [SLOP-0055](0055-an-edge-label-is-measured-on-its-box-not-the-edge-line-behind-it.md) (an edge label is measured on its box, never on its edge line) |
| **Enforced in** | src/mermaid/contrast/node-shapes.ts, which lists every name of each shape that fills its label twice, sets it off its fill, drops it or prints its own glyph, and composites the Label Backdrop from those lists<br>src/mermaid/contrast/rendered.ts, which measures each flowchart, swimlane and agentflow node's label on its Label Backdrop, skips a shape that draws no label, measures the console glyph, and treats a note or composite shape in a flowchart as the flowchart paints it<br>examples/scripts/browser/viewer.test.ts, whose translucent shape fixtures draw every flowchart shape under the classic and neo looks with fills at 80% opacity, and a business use case and actor under a translucent fill, and require the modelled colours to equal Chromium's paint on both viewer profiles in both modes |

## Decision

### The lens

#### Given

the model composited every flowchart node's fill once under its label, whatever its shape.
Drawing each shape of Mermaid 12.4.0 in Chromium with an 80% opacity fill, under both looks and on both viewer profiles, showed what each paints there.
Most shapes drawn in several paths, such as the stadium and the document, add an open outline whose fill closes only each curve, so the label still sits on one layer.
The double circle fills its outer and its inner circle, each over its own neo shadow, so its label sits on the fill composited twice.
Braces, and BPMN events, gateways, data objects, data stores and annotations, set the label off the fill, and the state shape draws no box in a flowchart.
The hourglass, bolt, crossed circle, filled circle, fork, start, stop, anchor and choice shapes drop their label.
The console shape prints a glyph in the node border colour, and the note and composite shapes paint as flowchart nodes, the composite ignoring a style statement's fill


#### We prefer

a per-shape Label Backdrop, listing every name each shape answers to and verified against Chromium with translucent fills, over compositing every fill once, reporting the multi-layer shapes as unauditable, or measuring text a shape never draws

#### Because

the colour behind the text is what the reader sees, a translucent fill makes each extra layer visible, and a label the shape drops cannot fail or pass for a reader

#### Unless

a Mermaid release changes how a shape draws its fill or places its label, in which case the browser fixtures fail until the lists follow

## Consequences

### Pros

- A translucent double circle is measured on the darker backdrop it paints, so a wrong pass or fail is gone.
- Labels beside braces and BPMN shapes are measured on the backdrop they actually sit on.
- Shapes that print no label no longer report findings a reader cannot see.
- The console glyph is measured as text.

### Cons

- Every alias of a shape must be listed by hand, and a new alias in a later Mermaid falls back to a single layer until the browser fixtures catch it.
- The icon and image shapes, which need a registered icon pack or an image, are not drawn by the fixtures.
