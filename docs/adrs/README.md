# Decision Records

One accepted decision per file, named `NNNN-slug.md` with a `SLOP-NNNN` id.
Start a new record from [TEMPLATE.md](TEMPLATE.md), add it to the table below, and record each relation on both records.
An accepted record is never rewritten: a change of mind is a new record that supersedes it.

| Record | Decision | Status |
|---|---|---|
| [SLOP-0001](0001-vendor-the-generator-into-the-bundle.md) | The bundle carries its own copy of the okf-yaml generator, schema and templates | superseded |
| [SLOP-0002](0002-host-tree-is-the-document.md) | Every policy reads the mdast tree the remark host already parsed | accepted |
| [SLOP-0003](0003-shared-document-context-per-round.md) | Whole-document data is derived once per round on a shared DocumentContext | accepted |
| [SLOP-0004](0004-lazy-language-view-on-nodes.md) | Paragraph and text nodes carry a language view that analyses on first read | accepted |
| [SLOP-0005](0005-concepts-file-is-project-vocabulary.md) | A project's CONCEPTS.md supplies the term names the language view tags as nouns | accepted |
| [SLOP-0006](0006-configuration-is-remark-plugin-options.md) | Configuration is remark plugin options, and a disabled policy never runs | accepted |
| [SLOP-0007](0007-a-finding-fails-or-the-policy-is-off.md) | A custom policy's finding is a fatal error, or the policy is off | accepted |
| [SLOP-0008](0008-rule-id-is-subsystem-category-and-short-name.md) | A policy identifier is its subsystem, then a category word and a short name | accepted |
| [SLOP-0009](0009-one-module-per-rule.md) | Each policy lives in its own module named by its short name | superseded |
| [SLOP-0010](0010-shared-code-groups-by-the-data-it-takes.md) | Shared code sits in the layer whose data it takes, and layers import downwards | accepted |
| [SLOP-0011](0011-code-complexity-is-gated-by-biome.md) | Code complexity is gated by Biome rules that fail the build | accepted |
| [SLOP-0012](0012-edits-splice-source-never-stringify.md) | Fixes splice source ranges and the adapter never stringifies the tree | accepted |
| [SLOP-0013](0013-a-fixer-refuses-when-unsure.md) | A fixer offers no edit whenever the input is ambiguous | accepted |
| [SLOP-0014](0014-every-edit-is-verified-before-it-is-exposed.md) | Every edit is reparsed and compared with the original before a finding may carry it | accepted |
| [SLOP-0015](0015-every-edit-rides-on-a-visible-finding.md) | An edit is applied only through a visible finding of a fixable policy | accepted |
| [SLOP-0016](0016-fix-behaviour-is-tested-on-real-inputs.md) | Fix behaviour is proven by real-input tests of edits, refusals and stability | accepted |
| [SLOP-0017](0017-budget-findings-are-never-autofixed.md) | Sentence and paragraph budget findings are reported and never autofixed | accepted |
| [SLOP-0018](0018-sentence-budget-finding-estimates-clauses.md) | A sentence budget finding estimates clauses to guide a split | accepted |
| [SLOP-0019](0019-paragraph-budget-finding-suggests-breaks.md) | A paragraph budget finding suggests breaks from lexical cohesion | accepted |
| [SLOP-0020](0020-em-dash-becomes-parentheses-or-colon.md) | An em-dash pair becomes parentheses and a lone em-dash becomes a colon | accepted |
| [SLOP-0021](0021-comma-run-of-code-spans-is-a-hidden-list.md) | A comma-joined run of three or more inline code spans is a hidden list | accepted |
| [SLOP-0022](0022-diagrams-are-measured-by-mermaids-own-parsers.md) | Every diagram is read through Mermaid's own parsers, never by scanning its text | accepted |
| [SLOP-0023](0023-a-diagram-is-a-mermaid-code-node-of-the-host-tree.md) | A diagram is a mermaid code node of the host's tree, mapped back to the source by line | accepted |
| [SLOP-0024](0024-gaps-in-mermaids-parsers-get-the-narrowest-workaround.md) | Where Mermaid exposes nothing, the narrowest workaround is used and refuses when it would guess | accepted |
| [SLOP-0025](0025-colour-and-contrast-come-from-colorjs.md) | Colour parsing, compositing and WCAG contrast come only from colorjs.io | accepted |
| [SLOP-0026](0026-theme-colours-come-from-mermaids-theme-engine.md) | Theme colours come from Mermaid's own theme engine on a pinned Mermaid version | accepted |
| [SLOP-0027](0027-the-page-canvas-is-a-rule-option-that-defaults-to-github.md) | The page canvas is a contrast rule option that defaults to GitHub's light and dark pages | accepted |
| [SLOP-0028](0028-unmodelled-styling-is-an-error-never-a-guess.md) | Styling the contrast audit cannot model is reported as an error, never scored by a guess | accepted |
| [SLOP-0029](0029-thresholds-are-rule-options-not-environment.md) | Complexity thresholds are remark rule options, never environment variables | accepted |
| [SLOP-0030](0030-the-score-counts-what-a-reader-must-read.md) | The visual complexity score counts what a reader must read, not every record the parser keeps | accepted |
| [SLOP-0031](0031-mermaid-policies-report-and-never-edit-a-diagram.md) | Mermaid policies report findings with guidance and never edit a diagram | accepted |
| [SLOP-0032](0032-a-split-plan-is-verified-independently-and-by-reparse.md) | A split plan is offered only after an independent contract and a reparse of every emitted source | accepted |
| [SLOP-0033](0033-a-split-plan-follows-the-authors-structure.md) | A split plan folds the author's own structure first and refuses what it cannot draw faithfully | accepted |
| [SLOP-0034](0034-a-refused-plan-offers-the-list-or-matrix-that-reads-better.md) | A dense mesh or an unsorted star gets no plan, and the finding offers the matrix or list that reads better | accepted |
| [SLOP-0035](0035-a-plan-makes-the-fewest-folds-and-says-why-it-was-flagged.md) | A split plan makes the fewest folds that meet its target, keeps groups even, and says why it was flagged | accepted |
| [SLOP-0036](0036-author-families-keep-groups-apart.md) | Label families the author wrote keep a suggested group to one family under the strict rules | accepted |
| [SLOP-0037](0037-a-group-is-named-by-what-it-holds.md) | A split plan names each group by what it holds, never by one arbitrary member | accepted |
| [SLOP-0038](0038-a-stub-names-exactly-one-thing-and-draws-each-edge-once.md) | A detail's stub text has exactly one reading, and each edge it stands for is drawn once | accepted |
| [SLOP-0039](0039-plain-word-runs-and-min-items.md) | A long plain-word run is a hidden list, and every run rule takes a minItems option | accepted |
| [SLOP-0040](0040-mkdocs-includes-canonical-reference-documents.md) | The MkDocs site includes canonical reference documents at build time | accepted |
| [SLOP-0041](0041-standalone-cli-runs-the-native-remark-engine.md) | The standalone CLI runs the native remark engine with explicit write controls | accepted |
| [SLOP-0042](0042-biome-remains-the-only-typescript-linter.md) | Biome remains the only TypeScript linter with a 120-character wrapping target | superseded |
| [SLOP-0043](0043-eslint-only-enforces-blank-line-placement.md) | ESLint only enforces blank-line placement while Biome owns other TypeScript checks | accepted |
| [SLOP-0044](0044-theme-selection-is-delegated-to-the-pinned-engine.md) | Theme selection is delegated to the pinned Mermaid engine, with theme-name renderer branches unauditable per family | superseded |
| [SLOP-0045](0045-rule-definitions-live-in-src-rules-with-one-registry.md) | Each policy is one Rule Definition under src/rules, listed in one registry | accepted |
| [SLOP-0046](0046-viewer-profiles-are-verified-against-browser-paint.md) | Viewer Profiles are verified against a browser's computed paint, and mkdocs-material models Material's restyling of every family in scope | accepted |
| [SLOP-0047](0047-release-deploys-skip-repeat-browser-checks.md) | A release deploy builds the site without repeating the browser checks | accepted |
| [SLOP-0048](0048-mermaid-twelve-four-is-the-supported-engine-and-audit-scope.md) | Mermaid 12.4 is the supported engine, its per-family appearance is modelled, and nine cases are out of the audit scope | accepted |
| [SLOP-0049](0049-every-sankey-case-is-modelled-point-by-point.md) | Every Sankey diagram that renders is measured point by point, and a circular flow is a Render Failure | accepted |
| [SLOP-0050](0050-venn-text-is-measured-on-every-region-it-may-reach.md) | Venn style statements and positioned text are modelled, and each Venn text is measured on every region its glyphs may reach | accepted |
| [SLOP-0051](0051-a-handdrawn-scribble-is-measured-as-its-flat-pen-colour.md) | A handDrawn scribble is measured as the flat colour of its pen, and the handDrawn look is audited in every family it reaches | accepted |
| [SLOP-0052](0052-flowchart-labels-sit-on-the-backdrop-their-shape-paints.md) | A flowchart label is measured on the backdrop its shape paints under it, and a shape that drops its label measures no text | accepted |
| [SLOP-0053](0053-material-label-colour-replaces-authored-html-label-colour.md) | On mkdocs-material an HTML label is measured in Material's label colour over any authored colour, and an SVG label in its authored colour | accepted |
| [SLOP-0054](0054-number-retired-unused.md) | Number 0054 is retired without a decision | retired |
| [SLOP-0055](0055-swimlane-edge-labels-are-label-nodes-in-a-lane.md) | A swimlane edge label is measured as the Label Node Mermaid draws, on every lane between its edge's ends | superseded |
| [SLOP-0056](0056-use-case-labels-are-measured-on-every-backdrop-they-may-reach.md) | A use case label is measured on every backdrop a bound on its glyphs may reach, its body, a wide outline, a shadow, its boundary and, past the layout's clearance, anything not placed wholly before it | superseded |
| [SLOP-0057](0057-use-case-edge-labels-take-no-edge-style.md) | A use case edge label takes the theme's text colour, never its edge's style, and as SVG text sits on one layer of its box, which Material clears | accepted |
| [SLOP-0058](0058-swimlane-labels-are-measured-on-the-lanes-mermaid-stacks-between-their-ends.md) | A swimlane edge label is measured as a Label Node on each lane Mermaid stacks between its edge's ends, and one whose edge ends on a lane on everything those lanes hold | accepted |
| [SLOP-0059](0059-use-case-labels-are-measured-on-what-is-painted-under-and-over-them.md) | A use case label is measured on every backdrop painted under the glyphs a bound may reach, through every shape painted over them, and a short SVG label by its ink in the faces its viewer may draw | accepted |
| [SLOP-0060](0060-decisions-are-authored-one-markdown-file-per-decision.md) | Decisions are authored as one markdown file per decision, checked by the adr skill's audit | accepted |
