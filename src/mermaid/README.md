# Mermaid analysis architecture

This subsystem checks actual Mermaid code fences for visual complexity, readable text and visible Connectors in light and dark themes.
It uses official parser models and reports positioned errors through the custom remark plugin.
It does not edit diagram source automatically.

Start with the [package architecture](../../docs/ARCHITECTURE.md) for the document and event models, configuration and failure propagation.
Read [contributing](../../docs/CONTRIBUTING.md) to add a policy.
The [split planner](splitting/README.md) documents its own architecture and contracts; this page treats it as one component.

## Architecture

Where do shared parsing and policy-specific calculations meet?

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif",
    "htmlLabels": false
  }
---
flowchart TD
    D[DocumentContext]:::input --> A[Serial analyser]:::logic
    A --> F[Actual Mermaid fences]:::data
    F --> P[Official parsers]:::external
    P --> C[Complexity policy]:::logic
    P --> SA[Surface Analysis]:::data
    SA --> T[Contrast policies]:::logic
    C --> S[Split planner]:::logic
    S --> R[Positioned diagnostics]:::data
    C --> R
    T --> R
    classDef input fill:#c3affd29,stroke:#c3affd,stroke-width:2px
    classDef logic fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
    classDef data fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
    classDef external fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
```

The process-local Promise queue in [`analyze.ts`](analyze.ts) protects Mermaid's mutable parser and theme singletons.
[`markdown.ts`](markdown.ts) visits code nodes in the actual host tree and maps diagram-relative lines to absolute Markdown offsets.
It does not infer diagrams from Markdown-looking text inside other code blocks.

| Folder or module | Responsibility |
| --- | --- |
| [`analyze.ts`](analyze.ts) | Serial jobs, enabled-policy dispatch and fence-level failures |
| [`parsing/engine.ts`](parsing/engine.ts) | Mermaid lifecycle, browser shim, type detection and bounded caches |
| [`parsing/statistics.ts`](parsing/statistics.ts) | Official grammar/database adapters and common statistics |
| [`parsing/graph.ts`](parsing/graph.ts) | Canonical graph projections for supported diagram families |
| [`styling/declarations.ts`](styling/declarations.ts) | Official parser callbacks, supported declarations and source alignment |
| [`contrast/analysis.ts`](contrast/analysis.ts) | Surface Analysis: resolve text surfaces in both themes and list unauditable styling |
| [`../rules/mermaid/`](../rules/README.md) | The Rule Definitions that the engine dispatches per fence |
| [`contrast/policy.ts`](contrast/policy.ts) | Apply the 4.5:1 text threshold and word unauditable findings |
| [`contrast/connectors.ts`](contrast/connectors.ts) | Apply the 3:1 Connector threshold to edges, arrowheads, message lines and lifelines |
| [`contrast/colors.ts`](contrast/colors.ts) | Color.js conversion, compositing and WCAG ratios |
| [`complexity/metrics.ts`](complexity/metrics.ts) | Visual complexity formula, presets and targets |
| [`complexity/policy.ts`](complexity/policy.ts) | Complexity errors and verified recommendation formatting |
| [`splitting/`](splitting/README.md) | Overview/detail recommendations and independent verification |

The Happy DOM repair must run before Mermaid loads because its sanitiser captures browser getters during initialisation.
Family adapters read official databases or typed Langium models instead of approximating syntax with regular expressions.
Parser-result caches are bounded and return cloned values; there is no source-only diagnostic cache.

## Fence processing sequence

How are multiple diagrams checked without sharing authored styles?

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false,
      "actorBorder": "#1c8778",
      "actorLineColor": "#1c8778",
      "signalColor": "#1c8778"
    },
    "look": "neo",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
    box rgba(195, 175, 253, 0.16) Input
        participant A@{ "type": "boundary" } as Remark adapter
        participant D@{ "type": "entity" } as DocumentContext
    end
    box rgba(233, 178, 106, 0.16) Logic
        participant M@{ "type": "control" } as Mermaid queue
        participant R@{ "type": "control" } as Selected policy
    end
    box rgba(242, 160, 203, 0.16) External
        participant P@{ "type": "boundary" } as Official parsers
    end
    A->>M: Analyse one enabled Mermaid policy
    M->>M: Await earlier jobs
    M->>D: Select actual Mermaid code nodes
    D-->>M: Fence sources and offsets
    loop Each fence in document order
        M->>P: Extract canonical statistics
        P-->>M: Statistics or parse failure
        alt Parse failure or Render Failure
            M->>M: Record positioned parse diagnostic
        else Valid diagram
            M->>R: Source, statistics and options
            R-->>M: Policy findings and diagram lines
            M->>M: Map findings to Markdown offsets
        end
    end
    M-->>A: Current diagnostics
```

The adapter runs the contrast policy and then complexity as separate queue jobs when both are enabled.
Each job visits every selected fence; the statistics cache can reuse the same diagram's canonical result.
Parse failures skip policy evaluation for that fence and become errors attributed to the selected policy.
A Render Failure, a Sankey diagram whose layout Mermaid cannot draw, is reported the same way.
Disabled policies do not evaluate unrelated options or run their analysis.

## Contrast sequence

How do parser facts become a readable-colour decision?

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false,
      "actorBorder": "#1c8778",
      "actorLineColor": "#1c8778",
      "signalColor": "#1c8778"
    },
    "look": "neo",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
    box rgba(233, 178, 106, 0.16) Logic
        participant C@{ "type": "control" } as Contrast policy
    end
    box rgba(88, 209, 229, 0.16) Data
        participant S@{ "type": "entity" } as Style and surface models
    end
    box rgba(242, 160, 203, 0.16) External
        participant P@{ "type": "boundary" } as Mermaid runtime
        participant W@{ "type": "boundary" } as Color.js
    end
    C->>P: Parse source and resolve database
    C->>S: Read supported style declarations
    C->>P: Resolve both themes and restore configuration
    P-->>C: Canonical data and theme colours
    loop Each theme and text surface
        C->>S: Resolve foreground and background
        S-->>C: Text surface and source line
        C->>W: Composite colours and calculate contrast
        W-->>C: Ratio
        C->>C: Report ratios below 4.5 to 1
    end
    C->>C: Report unsupported styling as an error
```

Surface adapters account for supported node styles, text backgrounds, translucent fills and the configured page canvas.

Sequence diagrams have an ordered message model for participant groups, frames, notes and message backgrounds.
[`contrast/sequence-model.ts`](contrast/sequence-model.ts) places each label over the participant columns it spans: a group's fill, the page gap between groups, or the page beside an edge participant.
Rect fills composite over that region in statement order.

Venn diagrams have a layout model in [`contrast/surfaces/venn-geometry.ts`](contrast/surfaces/venn-geometry.ts), which repeats Mermaid's venn.js layouts for circles, region labels and Positioned Text cells.
[`contrast/surfaces/regions.ts`](contrast/surfaces/regions.ts) measures each text on every Venn Region under a bound on its glyphs, from [`contrast/surfaces/text-extent.ts`](contrast/surfaces/text-extent.ts), through every fill drawn after it.
[`venn.test.ts`](../../examples/scripts/browser/venn.test.ts) checks that layout and those bounds against Chromium; re-run it on every Mermaid bump.

Lifelines and message lines are exposed as Connector surfaces, which the text policy ignores.
Graph edges become Connectors in [`contrast/rendered.ts`](contrast/rendered.ts), over every container between each end and their closest shared container.
An unmodelled Connector is scoped to the connector policy, so it never blocks the text audit.

Custom `themeCSS`, unsupported rendering modes and unmodelled surfaces report unauditable errors rather than guessed contrast.
Theme transactions restore Mermaid configuration between theme resolutions.

The Viewer Profile in [`contrast/viewer.ts`](contrast/viewer.ts) picks each mode's theme and, for Material for MkDocs, the host colours that replace theme defaults.
[`viewer.test.ts`](../../examples/scripts/browser/viewer.test.ts) checks each profile against a browser's paint of its host; re-run it on every Mermaid or Material bump.

[`contrast/theme.ts`](contrast/theme.ts) accepts a pinned theme when the engine defines it, and resolves each mode's theme and look per family as Mermaid 12 does.
[`contrast/look.ts`](contrast/look.ts) models what the `neo` and `handDrawn` looks and the colour themes paint beyond theme variables.
That covers drop shadows, palette slots and the Pen a handDrawn shape is hatched with.
[`contrast/node-shapes.ts`](contrast/node-shapes.ts) gives each flowchart shape's Label Backdrop: a double circle's two layers, a caption off the fill, or no label at all.
Re-read the renderers that branch on a theme or look name on every Mermaid bump.

## Complexity and recommendations

The score combines nodes, edges, rows, containers and depth according to the selected preset.
The complexity policy calls [split planning](splitting/README.md) only above the acceptable score.
A recommendation can contain verified diagram sources, a list or matrix alternative, or a refusal with useful limits.
Sequence diagrams remain lintable but are not split because a graph projection would discard message order.

## Mermaid compatibility

Mermaid's diagram databases and their types are internal to its distribution, so every touch point lives in [`compat/`](compat/):

| Module | Owns |
| --- | --- |
| [`compat/types.ts`](compat/types.ts) | The only imports from `mermaid/dist/`, re-exported under unambiguous names |
| [`compat/api.ts`](compat/api.ts) | The deprecated `mermaidAPI`: a parsed diagram, the resolved site configuration and each diagram's resolved theme and look |
| [`compat/shapes.ts`](compat/shapes.ts) | Checked access: getters run on their own database, and collections, identifiers, numbers and flags are validated |

A changed shape throws `IncompatibleMermaidShape`, which reaches the reader as a positioned `Cannot parse` diagnostic naming what changed.
It never becomes an empty structure that reads as a simpler diagram.
A test fails if any other module imports `mermaid/dist/` or touches `mermaidAPI`.

Treemap hierarchy and Cynefin come from public grammar ASTs in [`parsing/projections.ts`](parsing/projections.ts).
Each projection applies its database's semantics, and its tests use Mermaid's own database as the oracle.
Treemap surfaces still read the native database, because only it compiles `classDef` styles onto nodes.
TreeView keeps its native normalisation, which adds the visible slash root.

On every Mermaid bump, run the package checks: `compat/types.ts` fails to compile when a type moves, and the oracle tests fail when a projection drifts.
Retire `compat/api.ts` when Mermaid's supported API exposes a parsed diagram's database and the resolved configuration.
Retire a native database read when Mermaid's public parser projects the same facts, and replace it with a projection under the same oracle tests.

## Verification

Run the [package checks](../../docs/CONTRIBUTING.md#verify-the-change) and inspect the [multiple-diagram corpus](fixtures/multiple-diagrams.md).
Parser, contrast and queue changes need behaviour coverage for multiple fences, source positions, malformed diagrams and style isolation.
Use the [revised corpus](fixtures/multiple-diagrams-fixed.md) to verify complete-document behaviour.
