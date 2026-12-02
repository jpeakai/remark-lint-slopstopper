# SLOP-0050: Venn style statements and positioned text are modelled, and each Venn text is measured on every region its glyphs may reach

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-02 |
| **Summary** | Lay Venn text out with venn.js as Mermaid does and measure it on every region a bound on its glyphs reaches |
| **Tags** | mermaid, contrast, accessibility, venn |
| **Relates to** | Extends [SLOP-0048](0048-mermaid-twelve-four-is-the-supported-engine-and-audit-scope.md) (Venn style statements and positioned text, left to issue #54 there, are now in the audit)<br>Extended by [SLOP-0059](0059-use-case-labels-are-measured-on-what-is-painted-under-and-over-them.md) (the widest-advance table bounds every use case label but a short SVG one whose font stack names its faces)<br>Extended by [SLOP-0056](0056-use-case-labels-are-measured-on-every-backdrop-they-may-reach.md) (the glyph-width bound Venn text is measured with now bounds use case labels too) |
| **Enforced in** | src/mermaid/styling/adapters.ts, whose Venn style reader keys each style statement by the sorted targets the renderer paints, or by a positioned text's id<br>src/mermaid/contrast/surfaces/venn-geometry.ts, which repeats Mermaid 12.4.0's venn.js layouts for the circles, region labels and positioned text cells, and bounds each text's glyphs<br>src/mermaid/contrast/surfaces/text-extent.ts, which bounds text width by the widest advance of each printable ASCII character in Verdana, Trebuchet MS, Arial, Helvetica and Tahoma, plus a tenth, and any other character at one em<br>src/mermaid/contrast/surfaces/regions.ts, which paints every circle fill, styled intersection fill and wide outline in drawing order and measures each text on every combination of them under its bound<br>examples/scripts/browser/venn.test.ts, which requires the modelled circles, label anchors and text cells to equal Chromium's and every drawn glyph to stay inside its bound<br>examples/scripts/browser/viewer.test.ts, which requires the styled, nested and translucent Venn fixtures to match Chromium's paint exactly on both viewer profiles in both modes, and an overflowing word and a random layout to paint nothing the model does not name |

## Decision

### The lens

#### Given

Mermaid 12.4.0 lays a Venn diagram out twice with venn.js: once for the circles and their labels, padded by 15, and once, padded by venn.padding, for the cells positioned text is centred in.
A region label is drawn in its area's group, so any circle drawn after it shows through its glyphs, and positioned text is drawn over every area.
A positioned text's cell is sized from the circles that contain its area, not the ones that bound it, and a long word overflows the cell, so text can cross into a neighbouring region.
Glyph widths depend on the viewer's fonts, which the analysis cannot measure.
venn.js starts four or more sets from a random constrained layout whenever that beats its greedy one, so those positions are not reproducible


#### We prefer

repeating both venn.js layouts in process, bounding each text's glyphs from a table of the widest common sans-serif advances, and measuring the text on every combination of fills under that bound, in drawing order.
A layout venn.js may start at random is measured on every combination of circles.
An outline at least 4 units wide is a backdrop, as in the browser test; a thinner one is a line.
A style value the browser would not parse is reported, not guessed.
We prefer this over measuring each text only on the region of its own sets, or reporting Venn style statements and positioned text as unauditable


#### Because

a text's own region is where its anchor sits, not everywhere its glyphs are drawn, and a bound that is never smaller than the drawn glyphs never misses a backdrop a reader sees, while an unaudited style statement gives no answer at all

#### Unless

a later Mermaid or venn.js changes the layout or paint order, in which case the geometry test fails until the model follows, or the maintainer wants Venn text measured only at its anchor

## Consequences

### Pros

- Venn style statements, positioned text and text over overlaps are audited instead of reported as unauditable.
- A label inside a circle drawn after it, or crossing into a neighbouring region, is measured on what a reader sees.
- Each circle takes its palette colour by its drawing order, as Mermaid assigns it.

### Cons

- Text near a region's edge may be measured on the neighbouring region too, because its bound exceeds the drawn glyphs.
- A font wider than the table's, by more than a tenth, can draw past the bound.
- A Venn diagram of four or more sets whose overlaps the greedy layout cannot fit is measured on every combination of circles, which can report a region a label never reaches.
