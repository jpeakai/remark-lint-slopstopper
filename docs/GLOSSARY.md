# Glossary

The ubiquitous language for `@jpeakai/remark-lint-slopstopper`.
Each term is written in Title Case wherever it is used, to mark it as this glossary's meaning rather than the plain-language one.
When a new domain term enters the code or the conversation, add it here in the same change.
Give it its own H2 and a place in the diagram.

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
---
flowchart LR
    MNT["Maintainer"]:::people
    AGT["Agent"]:::people
    REQ["Requirement"]:::rule
    DRC["Decision Record"]:::record
    DIA["Dialect"]:::record
    POL["Custom Policy"]:::rule
    PRE["Complexity Preset"]:::rule
    DOC["Document Context"]:::pipeline
    CON["Concepts File"]:::info
    DIG["Diagnostic"]:::info
    SPL["Split Plan"]:::info
    RDG["Row Diagram"]:::info
    NST["Name Stub"]:::info
    IPR["Interpunct Run"]:::info
    LPR["List Promotion"]:::info
    SFA["Surface Analysis"]:::pipeline
    VSC["Viewer Scenario"]:::info
    CNC["Connector"]:::info
    VPR["Viewer Profile"]:::rule
    HAN["Host Anchor"]:::info
    FBG["Finding Budget"]:::rule
    HRN["Harness"]:::people
    AAP["Automatic Approval"]:::rule
    CEL["Cell"]:::record
    SHL["Shell"]:::rule
    FLV["Flavour"]:::info
    HST["Host"]:::info
    MTR["Model Tier"]:::rule
    EVH["Eval History"]:::record
    ANN["Annotation"]:::record
    SSM["Session Metrics"]:::record
    THR["Thread"]:::info
    ACR["Acceptance Record"]:::record
    RDF["Rule Definition"]:::rule
    RRG["Rule Registry"]:::record
    APP["Appearance"]:::info
    ASC["Audit Scope"]:::rule
    PSL["Palette Slot"]:::info
    RFL["Render Failure"]:::info
    LBD["Label Backdrop"]:::info
    LCP["Label Colour Precedence"]:::rule
    LOV["Label Overflow"]:::info
    LND["Label Node"]:::info
    DLN["Default Lane"]:::info
    LOR["Lane Order"]:::info
    NBX["Nested Box"]:::info
    PTX["Positioned Text"]:::info
    VRG["Venn Region"]:::info
    PEN["Pen"]:::info
    RDX["Redux Theme"]:::info
    CVR["Cover"]:::info
    FCE["Face"]:::info
    DPF["Design Profile"]:::record
    TPF["Taste Preference"]:::people
    RDE["Reasonable Default"]:::info

    MNT -- states --> REQ
    REQ -- binds --> AGT
    DRC -- records --> REQ
    DIA -- places --> DRC
    PRE -- tunes --> POL
    CON -- feeds --> DOC
    DOC -- serves --> POL
    POL -- reports --> DIG
    DIG -- may carry --> SPL
    SPL -- may hold --> RDG
    RDG -- links off to --> NST
    DOC -- derives --> IPR
    DIG -- may carry --> LPR
    SFA -- serves --> POL
    MNT -- reviews --> VSC
    SFA -- lists --> CNC
    VPR -- shapes --> SFA
    HAN -- feeds --> VPR
    FBG -- bounds --> DIG
    HRN -- runs --> AGT
    AAP -- confines --> HRN
    SHL -- names --> CEL
    CEL -- runs under --> HRN
    MTR -- picks the model of --> CEL
    FLV -- stages --> CEL
    HST -- picks --> VPR
    CEL -- appends to --> EVH
    ANN -- is appended to --> EVH
    SSM -- fills a row of --> EVH
    THR -- is rolled into --> SSM
    ACR -- applies --> FBG
    RRG -- lists --> RDF
    RDF -- declares --> POL
    VPR -- resolves --> APP
    APP -- shapes --> SFA
    APP -- assigns --> PSL
    APP -- hatches with --> PEN
    ASC -- bounds --> SFA
    RFL -- is reported as --> DIG
    LBD -- feeds --> SFA
    LOV -- widens --> LBD
    VPR -- decides --> LCP
    LND -- feeds --> SFA
    DLN -- holds --> LND
    LOR -- spans --> LND
    NBX -- may hold --> LND
    PTX -- sits on --> VRG
    VRG -- backs --> SFA
    APP -- may name --> RDX
    CVR -- tints --> LOV
    FCE -- bounds --> LOV
    TPF -- overrides --> RDE
    TPF -- shapes --> DPF
    RDE -- completes --> DPF
    FLV -- stages --> DPF

    linkStyle default color:#0f172a

    classDef people    fill:#1e40af,stroke:#93c5fd,color:#fff,stroke-width:2px
    classDef info      fill:#92400e,stroke:#fcd34d,color:#fff,stroke-width:2px
    classDef rule      fill:#6d28d9,stroke:#c4b5fd,color:#fff,stroke-width:2px
    classDef forbidden fill:#b91c1c,stroke:#fca5a5,color:#fff,stroke-width:2px
    classDef pipeline  fill:#047857,stroke:#6ee7b7,color:#fff,stroke-width:2px
    classDef record    fill:#334155,stroke:#cbd5e1,color:#fff,stroke-width:2px
```

## Acceptance Record

The evidence that one diagram comparison passed its family, facts, findings, renders and site checks on its own.
`bun run accept:examples` writes one per example; see [the runner guide](../examples/scripts/README.md#accept-comparisons).

## Agent

An AI coding assistant working in this repo, such as Claude Code or Codex.
Every Agent is bound by the instructions in [AGENTS.md](../AGENTS.md).

## Annotation

A reviewer's observation of one Cell run, such as a repair that split too little, whether the run passed or failed.
It is an Eval History row of kind `annotation` that names its run's `dir`.
It carries tags, a note and a hashed copy of the run's evidence.
Its tags accumulate across runs, so a repeated observation becomes a pattern worth steering a skill on.
`bun run eval:annotate` writes it through [`annotate.ts`](../examples/scripts/evals/annotate.ts).

## Appearance

The Mermaid theme and look one diagram renders with in one viewer mode, such as `redux-color` with `neo`.
Mermaid 12 resolves it from the diagram's front matter, then the viewer's initialisation, then its own per-family defaults, and the Surface Analysis resolves it the same way; see [Mermaid text contrast](../RULES.md#mermaid-text-contrast).

## Audit Scope

The diagram families and styling cases the contrast policies measure.
Each case outside it, such as a mindmap or custom `themeCSS`, is always reported as unauditable with an out-of-scope reason; [SLOP-0044](adrs/mermaid/0044-mermaid-twelve-four-is-the-supported-engine-and-audit-scope.md) records the list.

## Automatic Approval

How every repair run lets an Agent's command leave the Harness's sandbox.
The sandbox stays on, and the Harness's automatic reviewer approves or refuses each request to run outside it.
See [SLOP-0057](adrs/dev/0057-repair-runs-use-automatic-approval.md).

## Cell

One example repaired once in the eval matrix, by one Harness and model, staged with one Flavour and judged for one Host.
Its id is `<example>.<harness>.<model>.<flavour>.<host>`, such as `02.claude.opus-5-5.osakanights.github`.
It is defined in [`catalogue.ts`](../examples/scripts/evals/catalogue.ts).

## Complexity Preset

A named set of visual complexity thresholds for Mermaid diagrams, such as `high-density` or `low-density`.
It is distinct from the root export, which is an upstream remark-lint preset.
Definitions live in [`metrics.ts`](../src/mermaid/complexity/metrics.ts).

## Concepts File

The `CONCEPTS.md` in the working directory whose headings name project terms for the prose policies.
Only the term names are read, and a missing file is not an error.

## Connector

A line that joins diagram elements, such as a graph edge with its arrowhead, a sequence message line or a lifeline.
Borders, axes and invisible layout links are not Connectors.
The Surface Analysis lists Connectors separately from text, and only the connector contrast policy reads them.

## Cover

The paint of a use case, note or JSON table that Mermaid draws after an overflowing use case label, over its glyphs.
An opaque Cover hides the glyphs; a translucent fill or an SVG shadow tints the glyphs and the backdrop beneath them alike.
It is modelled in [`usecase.ts`](../src/mermaid/contrast/surfaces/usecase.ts).

## Custom Policy

One of this package's own lint rules, enabled through `@jpeakai/remark-lint-slopstopper/remark`.
Each has a full identifier such as `prose/sentence-one-per-line` and one Rule Definition, listed in the Rule Registry.

## Decision Record

One accepted decision in [`docs/adrs/`](adrs), authored as one markdown file named by its `SLOP-NNNN` id.
It is never rewritten, and a later Decision Record supersedes it, with the relation recorded on both records.

## Default Lane

The lane Mermaid 12.4 adds to a swimlane diagram for the nodes declared outside every lane.
It is declared after the other lanes, so it is drawn first, and it is filled from the next palette slot; it has no title.
[`rendered.ts`](../src/mermaid/contrast/rendered.ts) adds it before measuring, as `withDefaultLane`.

## Design Profile

The complete visual definition a design-profiles skill build produces: how text, backgrounds, borders and fills are drawn, in light and dark mode.
It is each Taste Preference from its `seed.css`, with a Reasonable Default for every role left unstated.
The mermaidjs-diagrams skill applies it to every diagram type; see [component roles](component-roles.md).

## Diagnostic

One finding a Custom Policy reports, carrying its full identifier, a message and a source range.
Its shape is defined in [`src/types.ts`](../src/types.ts).

## Dialect

This repo's declared documentation conventions, in [docs/CONVENTIONS.md](CONVENTIONS.md).

## Document Context

The shared, lazily built view of one markdown document that every Custom Policy reads.
It is created by [`createDocument`](../src/document/context.ts).

## Eval History

The append-only `tmp/examples/evals/history.jsonl`, one row per Cell run, passed or failed, and one per Annotation.
Every row names its kind, `run` or `annotation`.
A row records the Cell's parameters, revisions, post-check results, `passed`, `wall_s` and its Session Metrics.
It is written by [`history.ts`](../examples/scripts/evals/history.ts).

## Face

A font a viewer may draw a font stack's text in, as advances and ink extents of each printable character.
Trebuchet MS, Verdana and Arial have one, Arial's also bounding Liberation Sans; a stack naming any other font has none.
The Faces live in [`text-extent.ts`](../src/mermaid/contrast/surfaces/text-extent.ts).

## Finding Budget

The most Diagnostics one diagram example may report for a rule, surface and theme, with the reason for the known limitation.
Budgets bound regression tests only; the plugin still reports every finding.
They live in [finding-budgets.yml](../examples/finding-budgets.yml).

## Flavour

What a Cell stages for its Agent.
`osakanights` and `v2ai` stage the repair skill colouring with that design profile.
`raw` stages no skill, so the linter's Diagnostics are the only guidance.

## Harness

The agent CLI a diagram repair runs under, such as Codex or Claude Code.
The repair runner gives each run its own run directory and the same prompt, post-checks and report whatever the Harness; see [the runner guide](../examples/scripts/README.md).

## Profile Post-Check

The post-check that holds every repaired fence to the staged skill's design profile outputs.
A fence's frontmatter must carry the `design_profile.ts mermaid-config --diagram TYPE` output for its own diagram type, and its group colours must come from `group-styles`.
A fence may add theme colours from the profile's `palette` or `group-styles` output where Mermaid's own colours fail the lint, but never `theme`.
A `raw` Cell has no profile, so the check does not apply to it.
It is defined in [`profile-check.ts`](../examples/scripts/profile-check.ts).

## Host

The surface a Cell's diagrams are judged for: `github` and `mkdocs`, which this project cannot change, or `richdocs`, which it owns.
Each Host picks the Viewer Profile its Cells are measured with.

## Host Anchor

One measured colour of the host page that the `mkdocs-material` Viewer Profile paints with in place of Mermaid's theme, such as `edge` or `nodeFill`.
Each is a computed Material custom property, read in both palettes; see [Mermaid viewer profiles](../RULES.md#mermaid-viewer-profiles).

## Host Default Surface

A text surface whose colours the viewer's Mermaid theme alone sets: the fence states no theme colour, no style reaches the text, and its box paints the same over the bare page.
It passes within 5% of its contrast target, because no fence styling can correct it for both modes; see [SLOP-0054](adrs/mermaid/0054-a-host-default-surface-passes-within-five-percent-of-its-target.md).

## Interpunct Run

A running paragraph whose prose joins items with interpuncts.
On one source line it is a flat list; stacked over several lines it is a two-level structure.
It is derived in [`interpunct-runs.ts`](../src/document/interpunct-runs.ts).

## Label Backdrop

The colour a node shape paints under its label: each layer of its fill, with the shadow it casts, over what lies behind the node.
A double circle fills two layers there; braces and BPMN captions leave the label on the backdrop behind the node.
[`node-shapes.ts`](../src/mermaid/contrast/node-shapes.ts) lists the shapes that differ from one layer.

## Label Colour Precedence

Which text colour a reader sees on a Mermaid label when an authored `color`, the theme and the host's stylesheet all set one.
On `mkdocs-material` the host's label colour replaces an authored colour on every HTML label, while an SVG label keeps it.
[`label-colour.ts`](../src/mermaid/contrast/label-colour.ts) decides which labels are HTML and which colour reaches them.

## Label Node

A swimlane edge label, which Mermaid 12.4 draws as a node of its own in one lane on the edge's route rather than on the edge.
It reads the node's `htmlLabels` setting, takes only the first of its link styles, and as SVG text has no box, so its text sits straight on its lane.
Which lane depends on the layout, so a label whose edge crosses lanes is measured on every lane between the edge's ends in the Lane Order, in [`rendered.ts`](../src/mermaid/contrast/rendered.ts).
A label whose edge ends on a lane itself has no rank in the layout, so it is also measured on those lanes' title strips and on every node and Nested Box they hold.

## Label Overflow

The glyphs of a use case label that Mermaid draws past its body.
An SVG label starts at its body's centre, so one wider than half the body runs past its edge, onto a wide outline, a shadow, the boundary behind it and, past the layout's clearance, whatever the layout may place there before it, under the Cover of whatever is painted after it.
A short SVG label is bounded by its ink in each Face its font stack names.
It is bounded in [`usecase-geometry.ts`](../src/mermaid/contrast/surfaces/usecase-geometry.ts).

## Lane Order

The order Mermaid 12.4 stacks a swimlane diagram's lanes in: as declared, or, under automatic lane ordering, by a deterministic greedy switch that brings the lanes each cross-lane edge joins closer together.
[`lane-order.ts`](../src/mermaid/contrast/lane-order.ts) reproduces it, so a crossing Label Node is measured only on the lanes stacked between its edge's ends.

## List Promotion

The automatic edit that turns a list hidden in running prose into a lead-in line and a real Markdown list.
Item text is sliced from the source, and the edit is verified against the list it declares.
It is built in [`promotion.ts`](../src/prose/promotion.ts).

## Maintainer

The owner of this repo.
Only the Maintainer states a Requirement.

## Model Tier

One of four price rungs, `t1` cheapest to `t4` dearest, each naming the model every Harness runs at it.
A Shell that reaches `t4` runs only with `--allow-t4`.

## Nested Box

A subgraph declared inside a swimlane lane, which Mermaid 12.4 draws as a flowchart subgraph box rather than a lane.
Its title reads the root `htmlLabels` setting, and the layout fits the box to its children with no room for that title, so the title may lie beneath them; [`rendered.ts`](../src/mermaid/contrast/rendered.ts) measures it on the box and beneath each child.

## Palette Slot

The position in a colour theme's palette that Mermaid gives one container, class, entity, requirement, participant or agentflow node kind.
Under `redux-color` each slot has its own light fill, which outranks a viewer's node fill.

## Pen

The colour rough.js strokes a shape's hatching with under the `handDrawn` look, after the stylesheet rules that reach a rough.js path.
The Surface Analysis measures text over a hatched shape against its Pen as a flat colour, never against the gaps between its lines; [SLOP-0047](adrs/mermaid/0047-a-handdrawn-scribble-is-measured-as-its-flat-pen-colour.md) records the model.

## Positioned Text

Text a Venn diagram attaches to a set or an overlap with a `text` statement, such as `text Mobile "app only"`.
Mermaid draws it after every area, centred in a cell over the area of those sets.
A long word may overflow into a neighbouring Venn Region.

## Reasonable Default

A value design-profiles generates for a role that no Taste Preference states.
It must pass every check; a Reasonable Default that fails is a fault in design-profiles, never a reason to bend the check.

## Redux Theme

One of Mermaid 12's `redux`, `redux-dark`, `redux-color` and `redux-dark-color` themes.
Mermaid 12.4 draws some shapes apart under them: a styled ER entity takes its authored styles inline on every path, and its rows draw no fill.

## Render Failure

A diagram that parses but that Mermaid's renderer cannot draw, so readers see an error in its place.
A Sankey diagram with a circular flow is one.
It is reported by the parse Diagnostic, `mermaid/parse-diagram-unparseable`, never as unauditable.

## Requirement

Something the Maintainer has stated the project must do or must never do.

## Rule Definition

The object one Custom Policy exports from `src/rules/prose/` or `src/rules/mermaid/`, named by its short name.
It declares the identifier, a one-line description, the options read, scope or input, whether it fixes, and its `check`.
Its interfaces live in [`src/rules/types.ts`](../src/rules/types.ts).

## Rule Registry

The ordered list of every Rule Definition in [`src/rules/index.ts`](../src/rules/index.ts).
The identifier lists and the fix order derive from it, and it fails to typecheck while an identifier lacks a definition.

## Ribbon

The filled band a Sankey diagram draws for one flow, with a width proportional to its volume.
A Ribbon is painted over the node labels it crosses, so text contrast measures those labels through it.
Natively it multiplies the colour channels under it at half opacity, and by default its colour runs as a gradient from its source node's colour to its target's.
Ribbons are not Connectors.

## Session Metrics

A run row's `session` field: tokens, cost, turns and tool calls over the agent's Threads, each Thread on its own, and every Automatic Approval decision.
Every figure is read from the session log the Cell keeps in its evidence.
A row written before them has no `session`, which reads as unknown, never as zero.
See [SLOP-0061](adrs/dev/0061-eval-rows-read-session-metrics-from-the-session-log.md).

## Shell

A named set of Cells, `<scope>-<tier>-<flavour>-<host>-<harness>`, where `*` stands for every value of a part.
The `inner` scope is examples 01, 02, 08, 10 and 30, and `outer` is every example; S1 to S18 are the Shells in run order.

## Split Plan

A verified recommendation for breaking one over-complex Mermaid diagram into smaller ones.
See [the splitting README](../src/mermaid/splitting/README.md).

## Row Diagram

A diagram of a Split Plan that draws the ER attributes or class members the overview drops.
It holds one relationship neighbourhood of kept nodes with their rows, and every relationship they take part in.
See [Row diagrams](../src/mermaid/splitting/README.md#row-diagrams).

## Name Stub

An entity a Row Diagram declares by name alone, with no rows, at the far end of a relationship that leaves the diagram.
Its rows are drawn in the Row Diagram that holds it as a member.

## Strict Validation

The check that each repaired diagram example keeps its family and facts and reports zero Diagnostics, alone and in one combined document.
No Finding Budget applies, and lint control comments fail it.
It is run by `bun run validate:examples` and by the repair runner, from [`strict.ts`](../examples/scripts/strict.ts).

## Surface Analysis

The theme-by-theme list of text surfaces Mermaid paints in one diagram, with each foreground, background and source line.
Styling it cannot model is listed explicitly instead of guessed.
Mermaid policies read it and own their thresholds; [`analyzeSurfaces`](../src/mermaid/contrast/analysis.ts) builds it.

## Taste Preference

A value a design profile's `seed.css` states.
It is someone's chosen taste and always wins: no Reasonable Default, skill or check overrides it.

## Thread

One agent's part of a session: the root agent, a subagent it spawned, or the Harness's automatic reviewer.
Each Thread has its own model, model calls and tool calls, and every subagent is paired with the spawn that started it.
It is defined in [`threads.ts`](../examples/scripts/evals/sessions/threads.ts).

## Venn Region

The part of a Venn diagram inside exactly one combination of circles, with the outlines and styled intersection fills over it.
Venn text is measured on every Venn Region its glyphs may reach, through every fill drawn after it.

## Viewer Profile

How a host paints Mermaid, set by the contrast policies' `viewer` option: `github` or `mkdocs-material`.
It decides how each mode initialises Mermaid, from which each diagram's Appearance follows, and which host colours replace the theme's.
A diagram comparison takes a profile other than `github` from [viewer-profiles.yml](../examples/viewer-profiles.yml).
See [Mermaid viewer profiles](../RULES.md#mermaid-viewer-profiles).

## Viewer Scenario

One way a reader sees a rendered diagram: a theme, a page background and an image format.
The render verifier draws every diagram example in each Viewer Scenario; see [the runner guide](../examples/scripts/README.md#verify-renders).
