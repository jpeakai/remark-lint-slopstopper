# SLOP-0053: On mkdocs-material an HTML label is measured in Material's label colour over any authored colour, and an SVG label in its authored colour

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-02 |
| **Summary** | The Label Colour Precedence is modelled per label form and verified in Chromium on both viewer profiles |
| **Tags** | mermaid, contrast, accessibility, viewer |
| **Relates to** | See also [SLOP-0057](0057-use-case-edge-labels-take-no-edge-style.md) (an edge's authored colour never reaches a use case edge label, so Material has none to replace there)<br>Extended by [SLOP-0055](0055-swimlane-edge-labels-are-label-nodes-in-a-lane.md) (swimlane edge labels are measured as Label Nodes there)<br>Extends [SLOP-0046](0046-viewer-profiles-are-verified-against-browser-paint.md) (Material's restyling now covers the precedence between its label colour and an authored text colour)<br>See also [SLOP-0048](0048-mermaid-twelve-four-is-the-supported-engine-and-audit-scope.md) (the families and Mermaid 12.4.0 renderers whose labels render through .nodeLabel are the in-scope ones recorded there)<br>See also [SLOP-0028](0028-unmodelled-styling-is-an-error-never-a-guess.md) (agentflow and requirement styles are now modelled rather than reported as unmodelled)<br>See also [SLOP-0056](0056-use-case-labels-are-measured-on-every-backdrop-they-may-reach.md) (the SVG use case labels that record left undrawn wider than their shape are now drawn by the overflow fixtures) |
| **Enforced in** | src/mermaid/contrast/label-colour.ts, which decides from the root htmlLabels and the deprecated flowchart.htmlLabels whether a node, container, swimlane lane or edge label is drawn as HTML, and which authored colour reaches it on each viewer<br>src/mermaid/contrast/rendered.ts, src/mermaid/contrast/surfaces/usecase.ts and src/mermaid/contrast/surfaces/models.ts, which measure flowchart, swimlane, agentflow, class, state, ER, use case and requirement labels through that precedence<br>src/mermaid/styling/properties.ts, whose inlinedPropertiesOf drops an authored !important declaration where the renderer appends its own, as the browser drops the invalid result, and keeps its value where the class diagram renderer inlines it as written<br>src/mermaid/styling/adapters.ts, which reads agentflow and requirement style and classDef statements so their authored colours are measured instead of reported as unmodelled<br>examples/scripts/browser/viewer.test.ts, whose authored fixtures give each of those families a style statement colour, a class colour, a Markdown label, a linked node, a styled container and an edge label colour, under the classic and neo looks with HTML labels and with the root and deprecated htmlLabels set to false, and require the modelled colours to equal Chromium's paint on both viewer profiles in both modes, with the site's and with distinct anchors |

## Decision

### The lens

#### Given

the model measured an authored text colour from a style statement or classDef as the colour a reader sees on every viewer.
Drawing every family whose labels render through .nodeLabel on a Material page with Mermaid 12.4.0 showed that Material's .nodeLabel p and .edgeLabel p rules colour the paragraph each HTML label wraps its text in.
That paragraph never inherits the colour Mermaid sets inline on the label, so Material's label or edge colour replaces every authored colour, an !important one, a class colour and a Markdown label's included.
With htmlLabels false Mermaid draws SVG text whose authored colour is an inline !important fill, which Material's rules never beat.
Mermaid reads the root htmlLabels alone for a node label, falls back to the deprecated flowchart.htmlLabels for container and edge labels, and reads only flowchart.htmlLabels for a swimlane lane title.
An SVG flowchart or state container title takes a class's colour but not a style statement's.
Every renderer but the class diagram's appends its own !important to the styles it inlines, so a declaration the author already marked !important becomes invalid and the browser drops it, fill and colour alike; an edge's stroke and a class's style keep the value


#### We prefer

modelling the Label Colour Precedence per label form, verified against Chromium with authored colours distinct from every Material anchor, over measuring the authored colour on every label, measuring Material's colour on every label, or reporting authored colours on Material as unauditable

#### Because

a reader on a Material site sees Material's label colour on an HTML label whatever the diagram authored, so measuring the authored colour gives a silent wrong pass or fail, while an SVG label shows exactly its authored colour

#### Unless

Material's themeCSS or Mermaid's label markup changes which element carries the colour, in which case the authored browser fixtures fail until the model follows

## Consequences

### Pros

- Authored text colours on Material are measured in the colour readers see, in both palettes.
- Agentflow and requirement styles, and class notes, are measured instead of being reported as unauditable.
- The github profile measures SVG container titles and linked nodes under the deprecated setting as Mermaid draws them.

### Cons

- An author on Material cannot recolour HTML label text through Mermaid styles; only the site palette or themeCSS changes it.
- Which renderers append !important, and which label each setting reaches, is copied from Mermaid 12.4.0 by hand.
- A swimlane's SVG edge labels and a use case's SVG labels wider than their shape are not drawn by the authored fixtures.
