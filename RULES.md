# Lint rule reference

This reference covers the custom policies exported by `@jpeakai/remark-lint-slopstopper/remark` and the upstream rules enabled by the root `@jpeakai/remark-lint-slopstopper` preset.
The root preset does not automatically enable the custom policies.
See [configuration](README.md#enable-custom-policies), [contributing](docs/CONTRIBUTING.md) and [architecture](docs/ARCHITECTURE.md).

## Entry points and severity

| Entry point | Enabled checks | Automatic edits |
| --- | --- | --- |
| `@jpeakai/remark-lint-slopstopper` | GFM and upstream recommended remark-lint rules | None provided by this package |
| `@jpeakai/remark-lint-slopstopper/remark` | Custom prose and Mermaid policies | Verified prose edits when `fix: true` |

Every enabled custom policy reports a fatal VFile error.
Custom severity settings accept errors or disabling, not warnings.
The upstream preset retains upstream message severity; the repository CLI uses `--frail`, so its findings also fail the command.
Using both entry points combines their checks.
`fix: true` applies verified prose edits but does not guarantee the file passes remaining rules.

## Custom policies

The registry is [`src/rules/index.ts`](src/rules/index.ts), and each policy's Rule Definition is `src/rules/{prose,mermaid}/{short-name}.ts`.
Identifiers and shared options are defined in [`src/types.ts`](src/types.ts).
Configuration uses the short policy name after the slash.

| Full identifier | Detects | Options | Automatic edit |
| --- | --- | --- | --- |
| `prose/sentence-one-per-line` | Multiple sentences on one line or a soft wrap within a sentence | None specific | Verified whitespace edits |
| `prose/sentence-word-budget-exceeded` | A sentence exceeding its word budget | `maxWords`, default 25 | None |
| `prose/paragraph-sentence-budget-exceeded` | A paragraph exceeding its sentence budget | `maxSentences`, default 5 | None |
| `prose/list-semicolon-delimited-run` | Two or more semicolons in one sentence | `minItems`, default 3 | List Promotion after a colon lead-in |
| `prose/list-interpunct-joined-run` | Items joined by interpuncts on one line | `minItems`, default 3 | List Promotion after a colon or of a whole paragraph |
| `prose/list-inline-enumeration-markers` | Inline markers such as `(a)` and `(b)` | None specific | Numbered List Promotion of a clean sequence |
| `prose/list-comma-labelled-run` | Comma-joined segments that each open with a label | `minItems`, default 3 | List Promotion when every segment is labelled |
| `prose/list-comma-code-run` | Comma-joined inline code spans | `minItems`, default 3 | List Promotion when the run closes its sentence |
| `prose/list-comma-plain-run` | A long comma-joined series of short words closing a sentence | `minItems`, default 5 | List Promotion after a colon lead-in |
| `prose/list-stacked-interpunct-runs` | Interpunct runs stacked on several lines | None specific | Nested List Promotion when every line has a label |
| `prose/punctuation-em-dash-in-prose` | An em-dash in prose | None specific | Parentheses for a pair, a colon for a lone dash |
| `prose/punctuation-interpunct-in-prose` | A stray interpunct outside a claimed run | None specific | A comma for each spaced interpunct |
| `mermaid/contrast-text-below-aa` | Rendered text below 4.5:1 or styling that cannot be audited | `canvas` or `viewer` with `host` | None |
| `mermaid/contrast-connectors-below-minimum` | Connecting lines and arrowheads below 3:1, or connectors that cannot be audited | `canvas` or `viewer` with `host` | None |
| `mermaid/complexity-visual-score-acceptable-exceeded` | Visual complexity exceeding the acceptable score | `preset`, `complexity` overrides | None |

Worked before-and-after examples live on the [prose example pages](docs-site/docs/examples/prose/sentences.md) and in the [diagram comparisons](docs-site/docs/examples/index.md).
The package's tests check every prose example against the policy it names.

### Sentence layout

[`sentence-one-per-line.ts`](src/rules/prose/sentence-one-per-line.ts) finds sentences sharing a line, and a soft wrap within one sentence.
With `fix: true` it splits or joins the lines at safe whitespace.
Fixes preserve visible words, Markdown structure, surrounding bytes, indentation and line endings.
Blockquotes, explicit hard breaks and ambiguous structural edits remain lint-only.
Encoded spaces at sentence boundaries can require manual correction.

Worked example: [Sentence layout](docs-site/docs/examples/prose/sentences.md#sentence-layout).

### Sentence word budget

[`sentence-word-budget-exceeded.ts`](src/rules/prose/sentence-word-budget-exceeded.ts) reports a sentence over its `maxWords` budget, default 25, with the count and suggested shorter sentences.
The rule does not rewrite or remove words.
Compromise and clause markers supply guidance, not semantic guarantees.
The budget counts whitespace-delimited projected words; a multiword domain concept still contains multiple words.

Worked example: [Sentence word budget](docs-site/docs/examples/prose/sentences.md#sentence-word-budget).

### Paragraph sentence budget

[`paragraph-sentence-budget-exceeded.ts`](src/rules/prose/paragraph-sentence-budget-exceeded.ts) reports a paragraph over its `maxSentences` budget, default 5.
It counts sentences, not lines, so one sentence per line still counts toward the budget.
It suggests paragraph breaks using lexical-cohesion cues, without moving text automatically.

Worked example: [Paragraph sentence budget](docs-site/docs/examples/prose/sentences.md#paragraph-sentence-budget).

### List promotion

The list policies find a list hidden in running prose.
Their automatic edit is a List Promotion: a lead-in line followed by a real Markdown list.
Item text is sliced from the source, so links, emphasis and code travel unchanged.

Inside a list item the promoted list nests under the lead-in.
Tables, blockquotes, hard breaks and an item that would open as another block stay lint-only.
Each run policy takes a `minItems` option, a whole number of at least 2, read the same way by its check and its edit.

### Semicolon-delimited run

[`list-semicolon-delimited-run.ts`](src/rules/prose/list-semicolon-delimited-run.ts) reports a sentence with two or more semicolons.
A single joining semicolon is allowed.
With a colon lead-in, the sentence becomes a bullet list, and a joining conjunction leaves the last item.
Without a colon there is no lead-in to keep, so the sentence stays reported for a manual rewrite.

Worked example: [Semicolon-delimited run](docs-site/docs/examples/prose/lists.md#semicolon-delimited-run).

### Interpunct-joined run

[`list-interpunct-joined-run.ts`](src/rules/prose/list-interpunct-joined-run.ts) reports items joined by interpuncts on one source line.
It reports three items or more by default.
With `fix: true` the items follow the label as a list.

Without a colon the run must be the whole paragraph.
A shorter run is no list, so the stray-interpunct policy reports its glyphs instead.
A separator inside a link or emphasis leaves the run lint-only.

Worked example: [Interpunct-joined run](docs-site/docs/examples/prose/lists.md#interpunct-joined-run).

### Inline enumeration markers

[`list-inline-enumeration-markers.ts`](src/rules/prose/list-inline-enumeration-markers.ts) reports the first two markers of one family inlined in a paragraph.
The families are letters, numbers and roman numerals in parentheses.
A clean sequence becomes a numbered list.

A gap, a mixed family or markers split across sentences stay reported.
Two markers joined only by a conjunction read as cross-references, so they stay reported too.

Worked example: [Inline enumeration markers](docs-site/docs/examples/prose/lists.md#inline-enumeration-markers).

### Comma-joined labelled run

[`list-comma-labelled-run.ts`](src/rules/prose/list-comma-labelled-run.ts) reports three or more comma-joined segments that each open with a label.
A label is inline code or an identifier with a digit such as `MD025`, and content must follow it.
The edit keeps each label at the start of its item.

Bare labels with no content form a subject, not a list.
The edit applies only when every segment of the sentence is labelled.

Worked example: [Comma-joined labelled run](docs-site/docs/examples/prose/lists.md#comma-joined-labelled-run).

### Comma-joined code run

[`list-comma-code-run.ts`](src/rules/prose/list-comma-code-run.ts) reports three or more inline code spans joined by commas.
An "and" or "or" may precede the last span, and the check counts a run anywhere in a sentence.
The edit needs the run to close its sentence after a lead-in.
A run in the middle of a sentence, or one opening inside a link or emphasis, stays reported.

Worked example: [Comma-joined code run](docs-site/docs/examples/prose/lists.md#comma-joined-code-run).

### Comma-joined plain run

[`list-comma-plain-run.ts`](src/rules/prose/list-comma-plain-run.ts) reports a long run of short plain-word items that closes a sentence.
An item is one to three plain words without a verb inside it.
A code span, a number, a link or a clause therefore ends the run.
The run needs a colon before it, or a conjunction before its last item.
The default is five items, because a short series reads as ordinary English.

The edit needs the colon lead-in.
Without a colon there is no telling where the first item starts, so the run stays reported.

Worked example: [Comma-joined plain run](docs-site/docs/examples/prose/lists.md#comma-joined-plain-run).

### Stacked interpunct runs

[`list-stacked-interpunct-runs.ts`](src/rules/prose/list-stacked-interpunct-runs.ts) reports interpunct runs stacked on two or more lines of one paragraph.
When every line opens with a label, the edit builds a nested list with one parent item per label.
A line without a label has no parent item, so the paragraph stays reported.
Sentence layout never joins the lines of a stacked run.

Worked example: [Stacked interpunct runs](docs-site/docs/examples/prose/lists.md#stacked-interpunct-runs).

### Em-dash in prose

[`punctuation-em-dash-in-prose.ts`](src/rules/prose/punctuation-em-dash-in-prose.ts) reports an em-dash in any prose text, including headings and table cells.
A pair of dashes around an aside becomes parentheses, and a lone dash becomes a colon.
Each aside of a sentence is its own finding.

A numeric range wants an en-dash instead, so it stays reported.
A sentence that already holds a colon stays reported, as do three dashes in one sentence.
So do an aside that reads as a marker and a dash beside markup.

Worked example: [Em-dash in prose](docs-site/docs/examples/prose/punctuation.md#em-dash-in-prose).

### Interpunct in prose

[`punctuation-interpunct-in-prose.ts`](src/rules/prose/punctuation-interpunct-in-prose.ts) reports a stray interpunct outside a run that a list policy claims.
It reads headings and table cells too.
A spaced interpunct becomes a comma.
A glyph with no space beside it, as in a product name, stays reported for a manual decision.

Worked example: [Interpunct in prose](docs-site/docs/examples/prose/punctuation.md#interpunct-in-prose).

### Mermaid text contrast

[`contrast-text-below-aa.ts`](src/rules/mermaid/contrast-text-below-aa.ts) checks actual text surfaces in light and dark themes against 4.5:1.
The rule resolves supported styles, theme colours and translucent backgrounds using Color.js.
The default page canvas follows GitHub; pass the host's opaque `canvas.light` and `canvas.dark` values when different.
Unsupported CSS or unmodelled surfaces produce unauditable errors instead of passing silently.
The analysis renders as Mermaid 12.4 does; Mermaid 11 is not supported.

A Host Default Surface passes from 4.275:1, 5% below the target ([SLOP-0054](docs/adrs/mermaid/0054-a-host-default-surface-passes-within-five-percent-of-its-target.md)).
Only the viewer's theme sets its colours.
An edge label is one when the fence states no theme colour and no link style colours it.
A sequence note is one when the fence states no theme colour ([SLOP-0056](docs/adrs/mermaid/0056-a-sequence-note-is-a-host-default-surface-when-the-fence-states-no-theme-colour.md)).

An edge label is measured on its box over each backdrop its edge crosses ([SLOP-0055](docs/adrs/mermaid/0055-an-edge-label-is-measured-on-its-box-not-the-edge-line-behind-it.md)).
The edge line showing through a translucent box is not scored.

These cases are out of the audit scope, and each is always reported as unauditable with its reason:

- gitGraph, wardley, mindmap and cynefin diagrams
- block diagrams and event modeling diagrams
- treemap style modifiers other than fill, colour, stroke and font
- custom `themeCSS`, other than the two recipes below
- inline HTML label styles

Custom `themeCSS` is out of scope, with one exception: an opaque white text outline for C4 or TreeView text.
The outline is drawn before each glyph, so the glyph is measured against it at 4.5:1:

```css
.treeView-node-label { paint-order: stroke; stroke: #ffffff; stroke-width: 3px; stroke-linejoin: round; }
```

Use the selector `text` for C4, where the outline reaches every label and the title.
A C4 title inherits the diagram's root text colour.
Any other declaration, selector, stroke colour, width or join is reported as unauditable, as is C4 HTML text.

Sankey Ribbons are drawn over the node labels.
The rule follows Mermaid's own layout to find which Ribbons cover each point of a label, however many cross it.
Natively each Ribbon multiplies every colour channel under it at half opacity, so the label and its backdrop both darken.

A gradient Ribbon, Mermaid's default `linkColor`, changes colour along its run from the source node's colour to the target's.
A node without a `sankey.nodeColors` entry takes Mermaid's next Tableau 10 colour, and a node colour may be translucent.
A colour that is not a CSS colour is measured as the browser ignores it.
The node takes the text colour, the Ribbon's stroke paints nothing, and a gradient stop is black.

This normal-blend recipe, as the whole `themeCSS`, blends every Ribbon normally at a lower opacity instead:

```css
.link { mix-blend-mode: normal !important; stroke-opacity: 0.16; }
```

Each label is measured at every point of a box around it, one em per character and a line above and below.
Its worst pair is reported, naming the Ribbons over that point.
A label that crosses a node is measured over the node, and an `outlined` label over its outline in `mainBkg`.
Ribbons are filled areas rather than Connectors, so the connector policy does not measure them.
A Sankey diagram with a circular flow does not render, so it is reported as a Render Failure below.

Venn text is measured on the Venn Regions under it.
The rule follows Mermaid's own venn.js layouts to place each region label and each Positioned Text (`text Mobile "app only"`).
It then measures each one on every region its glyphs may reach, overlaps included.
Glyph extents are bounded from the widest common sans-serif advances, so text near a region's edge may be measured on the neighbouring region too.
A region label drawn before a circle that covers it is measured through that circle's fill.

A use case label that runs past its body is measured on every backdrop its glyphs may reach.
These are a wide outline, the shadow and boundary behind it, and whatever Mermaid paints before it past the layout's clearance.
A note, JSON table or later use case painted over it is a Cover.
An opaque Cover hides the glyphs, and a translucent one tints them and their backdrop.

On `github` a short SVG label is bounded by its ink in each Face its theme's font stack names.
Every other label is bounded by the widest common sans-serif advances.

A `style` statement is measured where Mermaid paints it:

- on a set, its fill and `fill-opacity`, its outline `stroke` and width, and its label `color`
- on an intersection, such as `style Mobile,Web`, its opaque `fill` and label `color`
- on a Positioned Text's id, that text's `color`

An outline at least 4 units wide is measured as a backdrop; a thinner one is a line.
A style value the browser would not parse is reported as unauditable.
Four or more sets whose overlaps venn.js's greedy layout cannot fit may be laid out from a random start.
Their text is measured on every combination of circles.

A diagram that pins a theme is checked in that theme in both viewer modes, if the pinned Mermaid defines it.
An unknown theme name is an error rather than a silent fallback to the default colours.

Mermaid 12 gives some families their own default theme and look.
Flowchart, swimlane, agentflow, class, state, ER, requirement, sequence, use case and Venn diagrams default to the `redux-color` theme and the `neo` look.
A viewer that names a theme, as GitHub does, overrides the theme but not the look.
The rule resolves each diagram's theme and look the way Mermaid does, from its front matter, then the viewer, then those defaults.

A colour theme (`redux-color` or `redux-dark-color`) fills each container, class, entity, requirement, participant and agentflow node kind from its palette.
The `neo` look draws node and container shapes over a drop shadow, which shows through a translucent fill.
A styled ER entity with attributes is measured as Mermaid 12.4 draws its box and rows:

- under a redux theme, an authored fill covers the box and every row, and the rows draw no fill of their own
- under any other theme, the fill covers the box and the even rows, while the odd rows keep `rowOdd`
- an entity with one attribute has no even row

With `htmlLabels: false` an ER entity is drawn as SVG text in `textColor`.
Its relationship labels sit on a box of `erEdgeLabelBackground` under a colour theme, which ignores an override, and of `edgeLabelBackground` under any other.
On `mkdocs-material` that box is cleared, so the label sits on what lies behind it.

Drawn as HTML, an ER relationship label takes `nodeTextColor`, falling back to `textColor`.
Under a colour theme it sits on the theme's opaque `erEdgeLabelBackground` in every look.
Under any other theme it sits on `tertiaryColor` at half opacity.

Each flowchart label is measured on what its node shape paints under it:

- a double circle fills two circles, so its label sits on the fill composited twice
- braces, BPMN events, gateways, data objects, data stores and annotations set the label off the fill, on the backdrop behind the node
- the console shape's `>_` glyph is measured in the theme's node border colour
- the hourglass, bolt, crossed circle, filled circle, fork, start, stop, anchor and choice shapes draw no label, so nothing is measured

The redux themes repaint timeline nodes, and the `neo` look repaints them in a gradient theme.
The `handDrawn` look fills shapes with rough.js hatching, lines drawn in a pen with gaps between them.
Text is measured against the flat colour of that pen, composited over what lies behind the shape, as for a classic fill.
The pen is the colour rough.js is given, as the stylesheet rules that reach a rough.js path restroke it.
Material's node and cluster fills miss it, and a colour theme strokes a container's pen in its palette border colour.

Sequence diagrams are checked through their theme and ordered surface model.
In a diagram with coloured participant groups (`box`), each label is measured on every backdrop it can overlap:

- the group fill beneath it
- the page gap a message crosses between groups
- the page beside a group's edge participant, for self messages and side notes

Named group titles are measured in the theme's `textColor` on their own fill.
A group whose participants are declared apart, or a frame with no messages, reports an unauditable error.
The rule never edits a diagram.

Diagram comparisons:

- [Unreadable label](examples/diagrams/03-flowchart--unreadable-label--text-against-node-fills/) for text against a styled node fill
- [Legacy returns routing](examples/diagrams/05-flowchart--legacy-returns-routing--legacy-flowchart-theme-colours/) for theme variables
- [Checkout authorization sequence](examples/diagrams/07-sequenceDiagram--checkout-authorization-sequence--sequence-participants-messages/) for sequence participants
- [Order disposition volumes](examples/diagrams/24-sankey--order-disposition-volumes--flow-labels-volumes/) for Sankey labels
- [Checkout repository ownership](examples/diagrams/28-treeView--checkout-repository-ownership--portable-ownership-hierarchy/) for TreeView labels

### Mermaid connector contrast

[`contrast-connectors-below-minimum.ts`](src/rules/mermaid/contrast-connectors-below-minimum.ts) requires connecting lines and arrowheads to reach 3:1 against what lies behind them, in both themes.
It reads the same rendered surfaces as text contrast but reports independently, so either policy can be disabled alone.
It takes the same `canvas` or `viewer` options and never edits a diagram.

Each edge is measured over every container it crosses, from each end up to their closest shared container.
`stroke-opacity` dims only the line, while `opacity` dims the line and its arrowhead.
Invisible layout links (`~~~`), hidden strokes and node or container borders are not connectors.

Flowchart, swimlane, agentflow, class, state and ER edges are supported, as are sequence message lines and lifelines.
Native connectors are also measured, each from the paint Mermaid's renderer uses:

- architecture, requirement and ishikawa lines with their arrowheads
- use case relationships in their role colours
- C4 relations and TreeView hierarchy lines
- railroad tracks
- the timeline baseline and event connectors

A C4 or timeline arrowhead has no fill of its own and inherits the diagram's text colour.
Under the `neo` look a state transition ends in a barb filled with the theme's `transitionColor`.
An out-of-scope diagram reports its connectors as unauditable too.

Families that draw no relationship lines, such as pie, gantt and xychart, pass without findings.
Every other family reports that its connectors cannot be audited.

Diagram comparisons:

- [Checkout system context](examples/diagrams/15-C4Context--checkout-system-context--portable-system-context-view/) for C4 relation arrowheads
- [Returns responsibility lanes](examples/diagrams/25-swimlane--returns-responsibility-lanes--swimlane-headers-tasks/) for swimlane edges

### Mermaid viewer profiles

Both contrast policies take a `viewer` profile that describes how the host paints Mermaid.
Each profile is checked against the colours a browser computes for that host's rendered diagram.

`github`, the default, renders the default theme on a light page and the dark theme on a dark page, over `canvas`.
GitHub draws Mermaid in its own viewer frame, and one rule of that viewer's stylesheet reaches the diagram.
It paints the text of a linked node, from a `click` with `href`, in GitHub's accent blue.
An authored text colour on that node still wins.

`mkdocs-material` follows Material for MkDocs with Mermaid 12.4.
Material initialises Mermaid with no theme in both palettes and restyles diagrams with its own CSS.
So each family renders in its Mermaid 12 default theme and look.

Most use Mermaid's default theme, and the families listed above use `redux-color` and `neo`.
Material loads Mermaid 11 from its CDN unless the site supplies Mermaid itself.
So load Mermaid 12.4 as a global `mermaid` before Material's bundle, as this documentation site does.
Its colours come from the site's palette, so the profile takes measured `host.light` and `host.dark` colours instead of `canvas`:

| Anchor | Material custom property | Paints |
| --- | --- | --- |
| `canvas` | `--md-default-bg-color` | The page and label boxes; must be opaque |
| `text` | `--md-mermaid-label-fg-color` | Node, cluster, title and state note text, and the last unclassed text of a group |
| `edge` | `--md-mermaid-edge-color` | Edges, edge labels, messages, notes and number badges |
| `nodeFill` | `--md-mermaid-node-bg-color` | Nodes, sequence groups and rects |
| `accent` | `--md-mermaid-node-fg-color` | Sequence frame labels |
| `clusterFill` | `--md-default-fg-color--lightest` | Flowchart clusters and kanban columns |
| `accentText` | `--md-accent-bg-color` | Sequence number text |
| `line` | `--md-mermaid-sequence-actor-line-color` | Unclassed SVG lines, such as the first C4 relationship |
| `pageText` | `--md-typeset-color` | HTML text that sets no colour of its own |

Read each computed value on a page in each palette, for example in the browser console:

```js
getComputedStyle(document.body).getPropertyValue("--md-mermaid-edge-color")
```

A missing or invalid anchor is a configuration error that names it.
Material's label boxes use `--md-mermaid-label-bg-color`, which follows `--md-default-bg-color` unless the site overrides it.

The profile models Material's restyling of every family in the audit scope.
Each family's model is checked against a browser's paint of a Material page in both palettes:

- Flowchart, swimlane, agentflow, class, state, ER, use case and sequence text takes the host colours throughout.
- A colour theme's palette fills outrank Material's node and cluster fills, so light tints sit under the dark palette's light text and fail there.
- Under the `neo` look a sequence note keeps the theme's note fill, though its text takes `edge`.
- Kanban and requirement nodes take `nodeFill` and `text`, as do use case notes and JSON tables.
- Kanban columns take `clusterFill`.
- Requirement and use case edge labels sit on `canvas` in `edge`.
- Their lines and arrowheads take `edge`, as do C4 and timeline arrowheads.
- The first C4 relationship and a requirement containment marker's cross take `line`.
- Timeline events are drawn brightened by Mermaid, text and node alike, and are measured that way.

Material also paints the last unclassed text of each group in `text`.
It reaches these texts:

- pie legends and gantt axis labels
- timeline nodes
- quadrant chart texts and architecture titles
- railroad symbols
- the last label of each xychart axis, data series and legend
- the last text of each C4 boundary and relationship group, and the C4 title

On those families the host colours replace authored theme variables, as Material's stylesheet does.
Fills and strokes from inline styles, class definitions and link styles still win over the host, with one ER exception.
Outside the redux themes, an authored entity fill reaches the box and odd rows only as an attribute.
So `nodeFill` replaces it there, and it shows on the even rows alone.

An authored text `color` follows Material's label colour precedence.
Material's `.nodeLabel p` and `.edgeLabel p` rules colour the paragraph an HTML label wraps its text in.
So `text` or `edge` replaces the authored colour, even one marked `!important`.
This holds for flowchart, swimlane, agentflow, class, state, ER, requirement and use case labels, Markdown labels included.

An SVG label, drawn when `htmlLabels` is `false`, keeps its authored colour as an inline fill.
An SVG flowchart or state container title takes a class's colour but never a `style` statement's, on every viewer.
Mermaid reads the root `htmlLabels` for node labels, but falls back to the deprecated `flowchart.htmlLabels` for container and edge labels.

A swimlane edge label is a Label Node in one lane on its edge's route, on every viewer.
It reads the root `htmlLabels` alone and takes only the first declaration of its link style, keeping one marked `!important`.
As SVG text it has no box, so it sits straight on its lane.
Its lane depends on the layout.
So a label whose edge crosses lanes is measured on every lane between the edge's ends in the Lane Order, `automaticLaneOrdering` included.

A label whose edge ends on a lane itself may sit on anything those lanes hold.
So it is also measured on their title strips and on every node and Nested Box in them.
A subgraph nested in a lane is a Nested Box, drawn as a flowchart subgraph box.
Its title, which the layout leaves no room for, is also measured beneath each of its children.

A `handDrawn` lane's body shows only a colour theme's palette hatching, never an authored fill.
Nodes outside every lane sit in a Default Lane Mermaid draws before the declared ones, filled from the next palette slot.

Every renderer but the class diagram's appends its own `!important` to the styles it inlines.
So a declaration already marked `!important` is invalid and dropped, on every viewer.
Material repaints every sequence `box` and `rect` with its node fill, and translucent fills are composited before measuring.
Class and sequence arrowheads keep the theme's line colour, because Material's marker rules do not reach them.

Material's rules leave some families painted exactly as Mermaid's default theme in both palettes:

- radar, treemap and treeView
- venn, packet and info
- ishikawa

So a light radar on Material's dark palette fails.
Material leaves wardley and cynefin unstyled too, but both are out of scope on every viewer.
In Mermaid 12 Venn diagrams take `redux-color` and `neo`, which Material leaves unstyled.
A diagram that sets its own `themeCSS` replaces Material's stylesheet, so it is measured in Mermaid's default theme.
A Sankey with the Ribbon recipe and a C4 text outline are both measured this way.

Diagram comparisons are checked with the default `github` profile unless [viewer-profiles.yml](examples/viewer-profiles.yml) names another.
The [Warehouse pick confirmation](examples/diagrams/32-sequenceDiagram--warehouse-pick-confirmation--material-palette-arrowheads/) comparison is measured with `mkdocs-material` on this documentation site's palettes.
Worked configuration: [Match Material for MkDocs](docs-site/docs/guides/configuration.md#match-material-for-mkdocs).

### Mermaid visual complexity

[`complexity-visual-score-acceptable-exceeded.ts`](src/rules/mermaid/complexity-visual-score-acceptable-exceeded.ts) reports the measured score and offers verified split guidance where possible.
For diagrams with meaningful internal boundaries, guidance can contain an overview and detail sources.
Plans must pass independent recoverability, source round-trip and declared-loss checks.

A simple fan-out from one node can read more clearly as a list or sentence than as a diagram.
The rule never applies diagram changes automatically.
Sequence diagrams are not split because a graph projection would lose message order.
A use case diagram counts its JSON table rows as rows, and like every family leaves its notes uncounted.

The score is:

```text
(nodes + edges × edgeWeight + rows × rowWeight + subgraphs × subgraphWeight)
  × (1 + maximumDepth × depthWeight)
```

The default weights are:

- `edgeWeight: 0.5`
- `rowWeight: 0.25`
- `subgraphWeight: 3`
- `depthWeight: 0.1`

The default preset is `high-density`; available preset definitions and accepted overrides live in [`metrics.ts`](src/mermaid/complexity/metrics.ts).
The policy's error trigger is the acceptable visual score; node targets guide recommendations rather than defining another independently configurable rule.

Diagram comparisons:

- [Shop architecture](examples/diagrams/01-flowchart--shop-architecture--overview-detail-splitting/) for an overview and detail split
- [Loan underwriting decisions](examples/diagrams/02-flowchart--loan-underwriting-decisions--decision-flow-splitting/) for a decision-flow split
- [Purchase delivery return and refund lifecycle](examples/diagrams/08-sequenceDiagram--purchase-delivery-return-and-refund-lifecycle--ordered-sequence-phases/) for a manual split of a sequence into ordered phases
- [Checkout ledger storage detail](examples/diagrams/10-erDiagram--checkout-ledger-storage-detail--entity-rows-recoverable-detail/) for recoverable ER detail

### Supporting Mermaid parse failure

`mermaid/parse-diagram-unparseable` describes a supporting diagnostic, not a separate configurable policy.
A diagram that does not parse, such as a node label left unterminated as `A[Queue`, cannot be evaluated.
Correct the syntax before checking contrast or complexity.

The same diagnostic reports a Render Failure: a diagram that parses but that Mermaid cannot draw.
A Sankey diagram with a circular flow, such as `A,B,10` and `B,A,5`, fails with `circular link`, and readers see an error instead.

The remark adapter attributes a parse failure to the selected Mermaid policy as a cannot-evaluate error.
Disabling both Mermaid policies skips their parse checks.
Every diagram comparison parses, so none demonstrates this diagnostic.

## Shared custom-policy behaviour

Prose rules inspect running paragraphs and skip table cells, code blocks, frontmatter and HTML blocks.
The punctuation policies also read headings and table cells, because a stray glyph is wrong wherever it sits.
Lazy language views remain available to other rules on paragraph and text nodes, including nodes excluded from running prose.
Heading-defined terms from optional `CONCEPTS.md` enrich each document's NLP vocabulary without creating a vocabulary-enforcement rule.

Mermaid rules inspect actual Mermaid code nodes in the current host tree.
Multiple fences are evaluated independently, with source ranges mapped back to the Markdown file.
The analysis queue protects mutable official parser and theme state.

Native comments such as `<!--lint disable sentence-one-per-line-->` suppress matching diagnostics and their edit eligibility.
Suppression happens before fix selection.
Each round applies the visible edits of one policy, in a fixed order: list promotions, then glyph swaps, then sentence layout.
A promotion needs the separators a glyph swap would erase, and layout settles the blocks last.
The adapter reparses after each round and reports again until stable.

## Automatic edit verification

Every edit is reparsed and compared with the original before a finding may carry it.
Each fixer declares the exact change it expects, and any other difference withdraws the edit:

| Declared change | What the comparison proves |
| --- | --- |
| Layout | The tree is unchanged once text whitespace collapses |
| Glyph swap | The tree keeps its shape and every visible word |
| List Promotion | One paragraph becomes the declared lead-in and list, and nothing else moves |

Visible words are text, code, alt text and URLs, without joining conjunctions or enumeration markers.
A glyph swap or promotion that loses a word is a fixer defect, so it raises an error instead of being withdrawn.
A fixer offers no edit when its input is ambiguous, and the finding stays for a human.
One policy's edits are also verified together; when only the batch fails, the first edit lands and the next round reports the rest.

## Upstream recommended rules

These rules come from `remark-preset-lint-recommended`, loaded by [`index.ts`](index.ts).
They check Markdown structure and style rather than prose budgets or diagram semantics.
Examples use `⏎` for a newline and `·` for a space; those visible symbols are notation, not literal Markdown.

| Rule | Finds and resolves | Failing source | Corrected source |
| --- | --- | --- | --- |
| `final-newline` | Missing final newline | `Queue.` | `Queue.⏎` |
| `hard-break-spaces` | Excess trailing spaces in a hard break | `Queue.···⏎Worker.⏎` | `Queue.··⏎Worker.⏎` |
| `list-item-bullet-indent` | Unnecessary indentation before a list item | `·- Queue⏎` | `- Queue⏎` |
| `list-item-indent` | Excess spacing after a list marker; preset uses `one` | `-···Queue⏎` | `- Queue⏎` |
| `no-blockquote-without-marker` | Lazy quote continuation without its marker | `> Queue.⏎Worker.⏎` | `> Queue.⏎> Worker.⏎` |
| `no-duplicate-definitions` | Repeated reference definitions | `[Queue][queue]⏎⏎[queue]: /one⏎[queue]: /two⏎` | `[Queue][queue]⏎⏎[queue]: /one⏎` |
| `no-heading-content-indent` | Excess spacing before heading content | `#··Queue⏎` | `# Queue⏎` |
| `no-literal-urls` | Bare URLs | `https://example.test/queue⏎` | `<https://example.test/queue>⏎` |
| `no-shortcut-reference-image` | Image references omitting the explicit label pair | `![queue]⏎⏎[queue]: /queue.svg⏎` | `![queue][queue]⏎⏎[queue]: /queue.svg⏎` |
| `no-shortcut-reference-link` | Link references omitting the explicit label pair | `[queue]⏎⏎[queue]: /queue⏎` | `[queue][queue]⏎⏎[queue]: /queue⏎` |
| `no-undefined-references` | References without a definition | `[Queue][missing]⏎` | `[Queue](/queue)⏎` |
| `no-unused-definitions` | Definitions used by no reference | `Queue.⏎⏎[unused]: /queue⏎` | `Queue.⏎` |
| `ordered-list-marker-style` | Ordered markers differing from the preset's period style | `1) Queue⏎` | `1. Queue⏎` |

Upstream plugin package names prefix these identifiers with `remark-lint-`.
The preset also loads the `remark-lint` control plugin; it is not another content rule.
GFM parsing support is likewise not a lint rule.
No upstream automatic fixes are exposed by this package.

## Checks still requiring review

There is no general provenance, factual accuracy, canonical-concept naming or architecture-scope policy in the custom registry.
Passing these rules does not prove that an architectural claim matches implementation or that a document has no change-history smell.
Use a separate editorial review for factual accuracy, terminology and architecture scope.
