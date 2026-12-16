# Changelog

Every change a user of `@jpeakai/remark-lint-slopstopper` can see, by release.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and the package follows [semantic versioning](https://semver.org/).
While the package is at `0.x`, a minor release may break the public surface.
Anything under `Unreleased` is on `main` but not yet released.

## Unreleased

## 0.4.1 - 2026-12-17

### Changed

- The README on npm shows npm and CI badges and the animated pipeline diagram.
  The linter itself is unchanged from 0.4.0.

## 0.4.0 - 2026-12-07

### Changed

- A Host Default Surface passes contrast within 5% of its target (SLOP-0054).
  That is a label whose colours come from the viewer's theme, with no fence styling to correct them in both modes.
  A label the fence colours is still held to the full target.
  A sequence note counts as a Host Default Surface unless the fence states a theme colour.
- A split plan's detail diagrams bring back each group, stub, labelled edge and row exactly once.
  Recovery reports a relationship or row that no diagram draws, because a split plan never drops detail.
- Storage row diagrams keep each neighbourhood with its relationships and name stubs, whatever the statement order.
  An entity too large even alone keeps every row, in a row diagram of its own over the target.

## 0.3.0 - 2026-12-03

### Breaking

- The Mermaid contrast and complexity policies target Mermaid 12.4.0 and no longer support Mermaid 11.
  `mermaid` is pinned to 12.4.0 and `@mermaid-js/parser` to 2.0.1.
- Diagrams are measured in the theme and look Mermaid 12 gives each family.
  Flowchart, swimlane, class, state, ER, requirement, sequence and Venn diagrams default to the `redux-color` theme and the `neo` look, so their palette fills and drop shadows are now measured.
  Some diagrams that passed before now fail, especially on Material's dark palette.
- gitGraph, mindmap, block and event modeling diagrams are out of scope on every viewer, as wardley and cynefin already were, and are reported as unauditable.
  Treemap style modifiers, custom `themeCSS` and inline HTML label styles are reported as out of scope too.

### Changed

- Diagrams in the `handDrawn` look are now audited instead of being reported as unauditable.
  Text is measured against the flat colour of the pen rough.js hatches each shape with, composited over what lies behind it.
- The `github` and `mkdocs-material` viewer profiles now match the colours a browser paints on each host.
- `github`: linked flowchart and class nodes are measured in GitHub's accent blue, as GitHub's viewer paints them.
- HTML edge labels are measured on the boxes Mermaid paints behind the text, over the container they cross.
  Some labels that passed before now fail.
- Flowchart, class and state titles are measured in `textColor`, the colour Mermaid fills them with.
- Class relation multiplicities are now measured.
- `mkdocs-material`: number badges sit on the edge colour, state notes use the label colour, and class and sequence arrowheads keep the theme's line colour.
- `mkdocs-material`: every family in the audit scope is measured in the colours Material paints; RULES.md lists what each family takes.
- `mkdocs-material`: every host anchor is required, including `accentText` and the new `line` and `pageText`.
  A numbered sequence diagram is no longer unauditable for a missing one.
- `mkdocs-material`: a diagram that sets its own `themeCSS` is measured in Mermaid's default theme, because it replaces Material's stylesheet.
- Timeline titles are now measured, nodes in their own section colour, and events under the brightness Mermaid draws them with.
  Some timelines that passed before now fail.
- A translucent edge label box is also measured over its own edge, which shows through it.
- Kanban columns, treemap sections and leaves, and requirement labels are measured in the colours Mermaid paints them.
- Journey, timeline, ishikawa and C4 titles are measured in their painted colours.
- Gantt axis labels are measured at the opacity Mermaid draws them with.
- Venn intersections without a label are no longer measured.
- A Sankey label is reported once, at the worst point of the box around it, naming the Ribbons over that point.
  It is measured over any node it crosses, and on `mkdocs-material` in the colours Material paints Sankey nodes and its last label.
- A Sankey diagram with a circular flow is reported as a Render Failure under `mermaid/parse-diagram-unparseable`, since Mermaid draws an error instead, rather than as unauditable.
- A Sankey `themeCSS` other than the normal-blend recipe is reported as custom `themeCSS` out of scope.
- Venn labels are placed with Mermaid's own venn.js layout and measured on every region their glyphs may reach.
  A label inside a circle drawn after it is measured through that circle's fill, and each circle takes its palette colour in drawing order.
  Some Venn diagrams that passed before now fail.

### Added

- A diagram comparison measured with the `mkdocs-material` profile, linked from RULES.md.
- Use case and agentflow diagrams, new in Mermaid 12, are measured for complexity and contrast on both viewer profiles.
- Venn `style` statements and positioned `text` are measured, including text on an overlap, instead of being reported as unauditable.
- Timelines in the redux themes, and in the `neo` look, are measured in the colours those renderers paint instead of being reported as unauditable.
- Sequence and ER diagrams in the colour themes are measured instead of being reported as unauditable.
- Every Sankey diagram that renders is measured instead of being reported as unauditable.
  Mermaid's native multiply-blended Ribbons and gradient Ribbons are modelled, as are nodes without a colour, translucent node colours, zero or negative volumes, colours that are not CSS colours and labels under any number of Ribbons.

### Removed

- Wardley maps and Cynefin diagrams are out of scope and reported as unauditable on every viewer.
- The block, event modeling and mindmap diagram comparisons, whose families are now out of scope.
- Mindmaps are out of scope on `mkdocs-material`, and on any viewer when a node fill is translucent.

### Fixed

- A flowchart label is measured on the backdrop its node shape paints under it.
- `mkdocs-material`: an authored text `color` on an HTML label is measured in Material's label colour, which replaces it.
  This covers node, container, note and edge labels in flowchart, swimlane, agentflow, class, state, ER, requirement and use case diagrams.
  An SVG label, drawn when `htmlLabels` is `false`, keeps its authored colour.
- `mkdocs-material`: an SVG edge label is measured in `text`, on the backdrop and line its cleared box shows.
- A class note is measured in its own theme colours, and on `mkdocs-material` in `text`, instead of being reported as unauditable.
- An SVG flowchart or state container title ignores a `style` statement's colour, as Mermaid draws it.
- A node label's HTML or SVG form follows the root `htmlLabels` alone, as Mermaid 12.4 reads it, so a linked node under the deprecated `flowchart.htmlLabels: false` takes GitHub's link colour.
- A styled or classed composite state under the `neo` look is measured on Mermaid's main background, which replaces its palette slot.
- An ER entity with one attribute is measured on the one row it paints.
- Agentflow and requirement `style` and `classDef` statements are measured instead of being reported as unauditable.
- An authored declaration marked `!important` no longer stops the contrast audit.
  Every renderer but the class diagram's appends its own `!important`, which makes the declaration invalid, so it is measured as dropped.
  A double circle's label sits on its fill composited twice, so a translucent fill there is darker than before.
  Labels beside braces and under BPMN events, gateways, data objects and data stores, and beside BPMN annotations, are measured on the backdrop behind the node.
- Shapes that draw no label, such as the hourglass, bolt, fork and the start and stop circles, no longer report contrast for text a reader never sees.
- The console shape's `>_` glyph is measured in the theme's node border colour.
- A `note` or `composite` shape in a flowchart is measured as the flowchart paints it, and a composite ignores a `style` statement as Mermaid does.
- `mkdocs-material`: a business use case's stereotype is measured in Material's label colour.
- A styled ER entity is measured as Mermaid 12.4 paints it.
  Under a redux theme its rows show the authored fill once, over the box, and no longer report an error.
  An entity of one attribute no longer reports an even row it does not draw.
- `mkdocs-material`: ER entity text is measured in Material's label colour, which replaces an authored colour.
  Outside the redux themes Material's node fill replaces an authored entity fill on the box and odd rows.
- An ER relationship label drawn as SVG text, with `htmlLabels: false`, is measured on the box Mermaid 12.4 paints.
  Under `redux-color` or `redux-dark-color` that box is the theme's opaque `erEdgeLabelBackground`, which ignores an override.
  Under any other theme it is `edgeLabelBackground` at its own opacity, over the line.
- An ER entity drawn as SVG text is measured in `textColor`, which differs from `nodeTextColor` under `redux-dark-color`.
- An ER relationship label drawn as HTML is measured in `nodeTextColor`, as Mermaid 12.4's ER label rule paints it, where it was measured in `textColor`.
  The two differ under `redux-dark` and `redux-dark-color`.
  Its box under `redux-color` or `redux-dark-color` is picked by the theme's name alone, as Mermaid picks it, in every look.
- A use case label that runs past its body is measured on every backdrop its glyphs may reach.
  An SVG label starts at its body's centre, so a long one crosses a wide outline, a rectangle's shadow and the boundary behind it, and, past the layout's clearance, may reach the page and any shape the layout does not place wholly before it.
- An SVG label of a use case ellipse or rectangle is measured in `textColor`, the svg root's fill, which it inherits.
- A swimlane edge label is measured as the Label Node Mermaid 12.4 draws, on every viewer.
  It follows the root `htmlLabels` alone, so the deprecated `flowchart.htmlLabels: false` leaves it HTML.
  As SVG text it has no box and sits straight on its lane, and on `mkdocs-material` it keeps an authored colour there.
  It takes only the first declaration of its link style, and a label whose edge crosses lanes is measured on every lane between the edge's ends.
- A swimlane node outside every lane is measured in the Default Lane Mermaid 12.4 draws for it, with the next palette slot, instead of on the page.
- A swimlane edge label under `automaticLaneOrdering` is measured on the lanes Mermaid 12.4 stacks between its edge's ends, not on every lane.
- A swimlane edge label whose edge ends on a lane itself is also measured on those lanes' title strips and on every node and Nested Box they hold, where Mermaid may place it.
- A `handDrawn` swimlane lane's body is measured as the palette hatching a colour theme gives it, or as what lies behind it, instead of an authored fill that reaches only its title strip.
- A Nested Box, a subgraph inside a swimlane lane, is measured as the flowchart subgraph box Mermaid draws, with its own `htmlLabels` setting, pen and `neo` shadow.
  Its title, which the layout leaves no room for, is also measured beneath each of its children, so one hidden by an opaque child now fails.
- A use case edge label is measured in the theme's text colour, never its edge's authored colour, which Mermaid sets on the line alone.
  As SVG text it sits on one layer of its translucent box, over the line under it.
  `mkdocs-material`: as SVG text it is measured in `text`, on the backdrop and line its cleared box shows.
- A short SVG use case label, such as "Track parcel" or "Pay order", is no longer measured on a boundary Chromium never draws it over.
  On `github` it is bounded by its ink in the fonts its theme's font stack names, so it stays in its body under the redux themes.
- A note or JSON table that Mermaid paints over an overflowing use case label hides it, or tints both the label and what lies beneath when translucent, rather than being measured under it.
  A filled arrowhead beside an overflowing label is measured under it, and a JSON table's shadow is cast twice, by its box and its cells.
- A use case note drawn as SVG text is measured in its own fill, which it inherits, so it is reported as unreadable.
- A use case actor under the `handDrawn` look is measured on its `mainBkg` hatching.
- An SVG use case label draws an authored `<br>` as text and wraps a business use case's stereotype, and is bounded so.

## 0.2.2 - 2026-12-01

### Changed

- The logo's skull now meets the gem flush at both its top and its bottom edge, in the logo and both wordmarks.
- On the documentation site, the README wordmark follows the site's light and dark toggle.

## 0.2.1 - 2026-12-01

### Changed

- The logo's gem now sits flush with the top of the skull, in the logo and both wordmarks.
- The README drops its develop and documentation sections; contributor commands live in CONTRIBUTING.

## 0.2.0 - 2026-11-30

### Added

- `mermaid/contrast-connectors-below-minimum` requires connecting lines and arrowheads to reach 3:1 in both themes.
  It covers graph edges, sequence message lines and lifelines.
  It also measures the native lines of most other families that draw relationships, such as C4, mindmap and timeline.
  It is enabled with the other custom policies; families whose connectors are not modelled report an unauditable error.

- A `viewer` option for both Mermaid contrast policies, with `github` (the default) and `mkdocs-material` profiles.
  The Material profile measures diagrams against the site's palette colours, given as `host` anchors.

- An opaque white text outline in `themeCSS`, for C4 and TreeView text, is measured as the glyphs' backing instead of being unauditable.

- Sankey labels are measured through the Ribbons that cross them, for diagrams using the documented normal-blend `themeCSS` recipe.

### Changed

- The documentation site has a new logo, a collapsible left-hand navigation, and examples grouped by diagram family.
  Contributor references under `docs/` and the decision records are no longer published on the site; links to them open on GitHub.

- A Sankey diagram without the normal-blend Ribbon recipe is now reported as unauditable.
  Its Ribbons multiply-blend over the labels, so the earlier per-label results were not what a reader sees.

- Mermaid contrast policies accept any theme the pinned Mermaid defines, such as `neo` and `neo-dark`, instead of a fixed list.
  An unknown theme name now reports that Mermaid does not define it.

### Fixed

- `mermaid/contrast-text-below-aa` measures radar axis labels in `textColor`, the fill the browser paints them with.
  Mermaid only sets their CSS `color` to `radar.axisColor`, which SVG text ignores, so dark-theme axis labels are no longer reported.

- `mermaid/contrast-text-below-aa` measures labels in coloured sequence participant groups against what they actually sit on.
  It no longer reports the whole diagram as unauditable, and it now checks named group titles.
- Linting several files at once on Bun no longer fails some of them with "Cannot process file" while the Mermaid policies first load.

## 0.1.2 - 2026-10-28

### Changed

- The README and CLI guides describe installing the published package, and `remark-cli` runs it on Node without `--bun`.
- The package homepage is the documentation site, which now deploys with each release.

## 0.1.1 - 2026-10-28

### Fixed

- The `bin` entry is written in the form npm expects, so publishing no longer rewrites it.
- The package's own test suite no longer writes scratch files to the system temp directory.

## 0.1.0 - 2026-10-28

### Added

- The default export, a preset that enables GitHub Flavored Markdown and the recommended remark-lint rules.
- The `./remark` plugin with the prose and Mermaid policies that [RULES.md](RULES.md) documents.
- Automatic edits for the sentence layout, list promotion and punctuation policies, each verified by reparsing.
- The `remark-lint-slopstopper` CLI, which runs every policy without a config.
- Node builds and type declarations for every entry point, so the package runs on Node as well as Bun.
