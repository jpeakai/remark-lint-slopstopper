# Decision Records

Each accepted decision is one file, `AREA/NNNN-slug.md`, with a `SLOP-NNNN` id numbered in one sequence across the areas.
Start a new record from [TEMPLATE.md](TEMPLATE.md) in the area it governs, add it to the table below, and record each relation on both records.
An accepted record is never rewritten: a change of mind is a new record that supersedes it, and the superseded record moves to `superseded/` and to the superseded table.

## Development

How this project is built, tested, documented and released.

| Record | Decision |
|---|---|
| [SLOP-0002](dev/0002-shared-document-context-per-round.md) | Whole-document data is derived once per round on a shared DocumentContext |
| [SLOP-0008](dev/0008-shared-code-groups-by-the-data-it-takes.md) | Shared code sits in the layer whose data it takes, and layers import downwards |
| [SLOP-0009](dev/0009-code-complexity-is-gated-by-biome.md) | Code complexity is gated by Biome rules that fail the build |
| [SLOP-0014](dev/0014-fix-behaviour-is-tested-on-real-inputs.md) | Fix behaviour is proven by real-input tests of edits, refusals and stability |
| [SLOP-0038](dev/0038-mkdocs-includes-canonical-reference-documents.md) | The MkDocs site includes canonical reference documents at build time |
| [SLOP-0040](dev/0040-eslint-only-enforces-blank-line-placement.md) | ESLint only enforces blank-line placement while Biome owns other TypeScript checks |
| [SLOP-0041](dev/0041-rule-definitions-live-in-src-rules-with-one-registry.md) | Each policy is one Rule Definition under src/rules, listed in one registry |
| [SLOP-0043](dev/0043-release-deploys-skip-repeat-browser-checks.md) | A release deploy builds the site without repeating the browser checks |
| [SLOP-0053](dev/0053-decisions-are-authored-one-markdown-file-per-decision.md) | Decisions are one markdown file each, filed by area in one number sequence, and a superseded record moves aside |
| [SLOP-0057](dev/0057-repair-runs-use-automatic-approval.md) | Every repair run keeps the Harness's sandbox on and uses its automatic approval, with no flag to choose otherwise |
| [SLOP-0058](dev/0058-eval-cells-run-once-in-isolation.md) | Each eval Cell runs once in its own copy of the checkout, in parallel, and records a row whether it passes or fails |
| [SLOP-0059](dev/0059-reviewers-annotate-runs-in-the-history.md) | A reviewer annotates an eval run with its own history row, linked by dir and carrying a hashed copy of the evidence |
| [SLOP-0060](dev/0060-raw-cells-have-no-profile-check.md) | A raw eval Cell stages no skill, names none in its prompt and has no profile check |
| [SLOP-0061](dev/0061-eval-rows-read-session-metrics-from-the-session-log.md) | An eval row reads its tokens, cost, threads and reviewer decisions from the Harness's session log, and stops on anything it cannot account for |
| [SLOP-0061](dev/0061-eval-rows-read-session-metrics-from-the-session-log.md) | An eval row reads its tokens, cost, threads and reviewer decisions from the Harness's session log, and stops on anything it cannot account for |
| [SLOP-0062](dev/0062-included-subsystem-documents-publish-under-internals.md) | Included subsystem documents publish at reader-facing routes under internals |

## Prose

What the prose rules check and how they fix it.

| Record | Decision |
|---|---|
| [SLOP-0003](prose/0003-lazy-language-view-on-nodes.md) | Paragraph and text nodes carry a language view that analyses on first read |
| [SLOP-0004](prose/0004-concepts-file-is-project-vocabulary.md) | A project's CONCEPTS.md supplies the term names the language view tags as nouns |
| [SLOP-0015](prose/0015-budget-findings-are-never-autofixed.md) | Sentence and paragraph budget findings are reported and never autofixed |
| [SLOP-0016](prose/0016-sentence-budget-finding-estimates-clauses.md) | A sentence budget finding estimates clauses to guide a split |
| [SLOP-0017](prose/0017-paragraph-budget-finding-suggests-breaks.md) | A paragraph budget finding suggests breaks from lexical cohesion |
| [SLOP-0018](prose/0018-em-dash-becomes-parentheses-or-colon.md) | An em-dash pair becomes parentheses and a lone em-dash becomes a colon |
| [SLOP-0019](prose/0019-comma-run-of-code-spans-is-a-hidden-list.md) | A comma-joined run of three or more inline code spans is a hidden list |
| [SLOP-0037](prose/0037-plain-word-runs-and-min-items.md) | A long plain-word run is a hidden list, and every run rule takes a minItems option |

## Mermaid

How Mermaid diagrams are parsed, scored, split and audited for contrast.

| Record | Decision |
|---|---|
| [SLOP-0020](mermaid/0020-diagrams-are-measured-by-mermaids-own-parsers.md) | Every diagram is read through Mermaid's own parsers, never by scanning its text |
| [SLOP-0021](mermaid/0021-a-diagram-is-a-mermaid-code-node-of-the-host-tree.md) | A diagram is a mermaid code node of the host's tree, mapped back to the source by line |
| [SLOP-0022](mermaid/0022-gaps-in-mermaids-parsers-get-the-narrowest-workaround.md) | Where Mermaid exposes nothing, the narrowest workaround is used and refuses when it would guess |
| [SLOP-0023](mermaid/0023-colour-and-contrast-come-from-colorjs.md) | Colour parsing, compositing and WCAG contrast come only from colorjs.io |
| [SLOP-0024](mermaid/0024-theme-colours-come-from-mermaids-theme-engine.md) | Theme colours come from Mermaid's own theme engine on a pinned Mermaid version |
| [SLOP-0025](mermaid/0025-the-page-canvas-is-a-rule-option-that-defaults-to-github.md) | The page canvas is a contrast rule option that defaults to GitHub's light and dark pages |
| [SLOP-0026](mermaid/0026-unmodelled-styling-is-an-error-never-a-guess.md) | Styling the contrast audit cannot model is reported as an error, never scored by a guess |
| [SLOP-0028](mermaid/0028-the-score-counts-what-a-reader-must-read.md) | The visual complexity score counts what a reader must read, not every record the parser keeps |
| [SLOP-0029](mermaid/0029-mermaid-policies-report-and-never-edit-a-diagram.md) | Mermaid policies report findings with guidance and never edit a diagram |
| [SLOP-0030](mermaid/0030-a-split-plan-is-verified-independently-and-by-reparse.md) | A split plan is offered only after an independent contract and a reparse of every emitted source |
| [SLOP-0031](mermaid/0031-a-split-plan-follows-the-authors-structure.md) | A split plan folds the author's own structure first and refuses what it cannot draw faithfully |
| [SLOP-0032](mermaid/0032-a-refused-plan-offers-the-list-or-matrix-that-reads-better.md) | A dense mesh or an unsorted star gets no plan, and the finding offers the matrix or list that reads better |
| [SLOP-0033](mermaid/0033-a-plan-makes-the-fewest-folds-and-says-why-it-was-flagged.md) | A split plan makes the fewest folds that meet its target, keeps groups even, and says why it was flagged |
| [SLOP-0034](mermaid/0034-author-families-keep-groups-apart.md) | Label families the author wrote keep a suggested group to one family under the strict rules |
| [SLOP-0035](mermaid/0035-a-group-is-named-by-what-it-holds.md) | A split plan names each group by what it holds, never by one arbitrary member |
| [SLOP-0036](mermaid/0036-a-stub-names-exactly-one-thing-and-draws-each-edge-once.md) | A detail's stub text has exactly one reading, and each edge it stands for is drawn once |
| [SLOP-0042](mermaid/0042-viewer-profiles-are-verified-against-browser-paint.md) | Viewer Profiles are verified against a browser's computed paint, and mkdocs-material models Material's restyling of every family in scope |
| [SLOP-0044](mermaid/0044-mermaid-twelve-four-is-the-supported-engine-and-audit-scope.md) | Mermaid 12.4 is the supported engine, its per-family appearance is modelled, and nine cases are out of the audit scope |
| [SLOP-0045](mermaid/0045-every-sankey-case-is-modelled-point-by-point.md) | Every Sankey diagram that renders is measured point by point, and a circular flow is a Render Failure |
| [SLOP-0046](mermaid/0046-venn-text-is-measured-on-every-region-it-may-reach.md) | Venn style statements and positioned text are modelled, and each Venn text is measured on every region its glyphs may reach |
| [SLOP-0047](mermaid/0047-a-handdrawn-scribble-is-measured-as-its-flat-pen-colour.md) | A handDrawn scribble is measured as the flat colour of its pen, and the handDrawn look is audited in every family it reaches |
| [SLOP-0048](mermaid/0048-flowchart-labels-sit-on-the-backdrop-their-shape-paints.md) | A flowchart label is measured on the backdrop its shape paints under it, and a shape that drops its label measures no text |
| [SLOP-0049](mermaid/0049-material-label-colour-replaces-authored-html-label-colour.md) | On mkdocs-material an HTML label is measured in Material's label colour over any authored colour, and an SVG label in its authored colour |
| [SLOP-0050](mermaid/0050-use-case-edge-labels-take-no-edge-style.md) | A use case edge label takes the theme's text colour, never its edge's style, and as SVG text sits on one layer of its box, which Material clears |
| [SLOP-0051](mermaid/0051-swimlane-labels-are-measured-on-the-lanes-mermaid-stacks-between-their-ends.md) | A swimlane edge label is measured as a Label Node on each lane Mermaid stacks between its edge's ends, and one whose edge ends on a lane on everything those lanes hold |
| [SLOP-0052](mermaid/0052-use-case-labels-are-measured-on-what-is-painted-under-and-over-them.md) | A use case label is measured on every backdrop painted under the glyphs a bound may reach, through every shape painted over them, and a short SVG label by its ink in the faces its viewer may draw |
| [SLOP-0054](mermaid/0054-a-host-default-surface-passes-within-five-percent-of-its-target.md) | Text whose colours only the viewer's Mermaid theme sets passes at 95% of the WCAG target; text the fence can colour keeps the full target |
| [SLOP-0055](mermaid/0055-an-edge-label-is-measured-on-its-box-not-the-edge-line-behind-it.md) | A translucent edge label box is scored over each backdrop the edge crosses; the edge line showing through it is never a backdrop |
| [SLOP-0056](mermaid/0056-a-sequence-note-is-a-host-default-surface-when-the-fence-states-no-theme-colour.md) | A sequence note takes no style of its own, so in a fence with no theme colour it is a Host Default Surface and passes within 5% of its target |

## API

What the library, its remark plugin options and the CLI offer consumers.

| Record | Decision |
|---|---|
| [SLOP-0001](api/0001-host-tree-is-the-document.md) | Every policy reads the mdast tree the remark host already parsed |
| [SLOP-0005](api/0005-configuration-is-remark-plugin-options.md) | Configuration is remark plugin options, and a disabled policy never runs |
| [SLOP-0006](api/0006-a-finding-fails-or-the-policy-is-off.md) | A custom policy's finding is a fatal error, or the policy is off |
| [SLOP-0007](api/0007-rule-id-is-subsystem-category-and-short-name.md) | A policy identifier is its subsystem, then a category word and a short name |
| [SLOP-0010](api/0010-edits-splice-source-never-stringify.md) | Fixes splice source ranges and the adapter never stringifies the tree |
| [SLOP-0011](api/0011-a-fixer-refuses-when-unsure.md) | A fixer offers no edit whenever the input is ambiguous |
| [SLOP-0012](api/0012-every-edit-is-verified-before-it-is-exposed.md) | Every edit is reparsed and compared with the original before a finding may carry it |
| [SLOP-0013](api/0013-every-edit-rides-on-a-visible-finding.md) | An edit is applied only through a visible finding of a fixable policy |
| [SLOP-0027](api/0027-thresholds-are-rule-options-not-environment.md) | Complexity thresholds are remark rule options, never environment variables |
| [SLOP-0039](api/0039-standalone-cli-runs-the-native-remark-engine.md) | The standalone CLI runs the native remark engine with explicit write controls |

## Superseded

Records a later decision replaced move to `superseded/`, kept for their reasoning.
None yet.
