# Documentation lint architecture

This package separates its Markdown policies from shared document models, language analysis and Mermaid infrastructure.
The [remark adapter](../src/remark/plugin.ts) owns configuration, native suppression and optional source edits.
All models and caches are transient process memory.
See [contributing](CONTRIBUTING.md) to add a policy.
The [root export](../index.ts) is a separate upstream recommended remark preset; custom policies require `@jpeakai/remark-lint-slopstopper/remark`.

## Standalone CLI

The [CLI entry point](../src/cli/main.ts) supplies both the recommended preset and Custom Policies through `unified-engine`.
The engine owns file and glob discovery, native remark configuration, ignore files and reporting.
Convenience flags map into existing plugin options rather than defining another policy configuration format.

Check mode pins `fix: false` even when a configuration requests edits.
Explicit fix mode persists the adapter's verified source after processing, including when unfixable findings remain.
A processing exception blocks writes for that file.
The CLI resolves each output path against its VFile working directory.

`bun run build` compiles the CLI and every library entry point into JavaScript with external runtime dependencies, and emits their type declarations.
Each `exports` entry sends Bun to the TypeScript source, and sends Node and TypeScript to the build.
See [the CLI reference](cli.md) for user-facing contracts.

## Package boundaries

Which components own parsing, policy and reporting?

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
---
flowchart LR
    Host[Remark host]:::ingress --> Doc[DocumentContext]:::data
    Doc --> Prose[Prose orchestration]:::compute
    Doc --> Mermaid[Mermaid orchestration]:::compute
    Prose --> PR[Prose rules]:::compute
    Mermaid --> MR[Mermaid rules]:::compute
    PR --> Findings[Diagnostics]:::data
    MR --> Findings
    Findings --> Host
    classDef ingress fill:#2563eb,stroke:#bfdbfe,color:#ffffff,stroke-width:2px
    classDef compute fill:#7c3aed,stroke:#ddd6fe,color:#ffffff,stroke-width:2px
    classDef data fill:#0f766e,stroke:#99f6e4,color:#ffffff,stroke-width:2px
```

The host supplies its actual mdast tree to [`createDocument`](../src/document/context.ts).
String callers use the shared remark parser with GFM and frontmatter support.
The [prose orchestrator](../src/prose/analyze.ts) and [Mermaid orchestrator](../src/mermaid/analyze.ts) dispatch enabled rules without evaluating disabled policies.
The remark adapter loads the Mermaid subsystem only when a Mermaid policy runs.
Prose-only configurations do not initialise Mermaid or install its browser globals.

| Policy file | Responsibility |
| --- | --- |
| [`rules/index.ts`](../src/rules/index.ts) | The Rule Registry: every Rule Definition in order, the identifier lists and the fix order |
| [`rules/types.ts`](../src/rules/types.ts) | The prose and Mermaid Rule Definition interfaces |
| [`rules/prose/sentence-one-per-line.ts`](../src/rules/prose/sentence-one-per-line.ts) | Detect sentence layout and expose verified whitespace edits |
| [`rules/prose/sentence-word-budget-exceeded.ts`](../src/rules/prose/sentence-word-budget-exceeded.ts) | Enforce the word budget and suggest shorter sentences |
| [`rules/prose/paragraph-sentence-budget-exceeded.ts`](../src/rules/prose/paragraph-sentence-budget-exceeded.ts) | Enforce the sentence budget and suggest lexical groups |
| [`rules/prose/list-semicolon-delimited-run.ts`](../src/rules/prose/list-semicolon-delimited-run.ts) | Detect semicolon-delimited lists and promote them after a colon lead-in |
| [`rules/prose/list-interpunct-joined-run.ts`](../src/rules/prose/list-interpunct-joined-run.ts) | Detect single-line Interpunct Runs and promote them |
| [`rules/prose/list-inline-enumeration-markers.ts`](../src/rules/prose/list-inline-enumeration-markers.ts) | Detect inline enumeration markers and promote a clean sequence to a numbered list |
| [`rules/prose/list-comma-labelled-run.ts`](../src/rules/prose/list-comma-labelled-run.ts) | Detect comma-joined labelled items and promote fully labelled sentences |
| [`rules/prose/list-comma-code-run.ts`](../src/rules/prose/list-comma-code-run.ts) | Detect comma-joined code spans and promote a run that closes its sentence |
| [`rules/prose/list-comma-plain-run.ts`](../src/rules/prose/list-comma-plain-run.ts) | Detect long plain-word series and promote them after a colon lead-in |
| [`rules/prose/list-stacked-interpunct-runs.ts`](../src/rules/prose/list-stacked-interpunct-runs.ts) | Detect stacked Interpunct Runs and promote labelled lines to a nested list |
| [`rules/prose/punctuation-em-dash-in-prose.ts`](../src/rules/prose/punctuation-em-dash-in-prose.ts) | Detect em-dashes and swap unambiguous ones for parentheses or a colon |
| [`rules/prose/punctuation-interpunct-in-prose.ts`](../src/rules/prose/punctuation-interpunct-in-prose.ts) | Detect stray interpuncts outside claimed runs and swap spaced ones for commas |
| [`mermaid/contrast/analysis.ts`](../src/mermaid/contrast/analysis.ts) | Build the Surface Analysis of rendered surfaces in both themes |
| [`rules/mermaid/contrast-text-below-aa.ts`](../src/rules/mermaid/contrast-text-below-aa.ts) | Define the text contrast policy over [`contrast/policy.ts`](../src/mermaid/contrast/policy.ts), which applies its threshold |
| [`rules/mermaid/contrast-connectors-below-minimum.ts`](../src/rules/mermaid/contrast-connectors-below-minimum.ts) | Define the Connector policy over [`contrast/connectors.ts`](../src/mermaid/contrast/connectors.ts), which applies the 3:1 threshold |
| [`mermaid/contrast/viewer.ts`](../src/mermaid/contrast/viewer.ts) | Validate the Viewer Profile and its measured host colours |
| [`mermaid/compat/`](../src/mermaid/compat/types.ts) | Own every Mermaid distribution type, the deprecated API and checked database access |
| [`rules/mermaid/complexity-visual-score-acceptable-exceeded.ts`](../src/rules/mermaid/complexity-visual-score-acceptable-exceeded.ts) | Define the complexity policy over [`complexity/policy.ts`](../src/mermaid/complexity/policy.ts), which calculates VCS and reports split recommendations |

[`types.ts`](../src/types.ts) defines common options, diagnostics and edits.
The [Rule Registry](../src/rules/index.ts) lists every Rule Definition, and derives the policy identifiers and the order automatic edits land in.
The [Rule Definition map](../src/rules/README.md) explains the interfaces.
Mermaid parse failures and Render Failures are supporting diagnostics, not a separate configurable policy.

## Configuration and dispatch

How does one configuration reach each policy?

The [remark adapter](../src/remark/plugin.ts) reads its plugin options from `.remarkrc`, or from flags the [CLI](../src/cli/arguments.ts) maps into the same shape.
Each policy in the [Rule Registry](../src/rules/index.ts) stays enabled until its short name is turned off.

For every enabled rule, the adapter merges the shared `options` with that rule's own settings, so a rule's value wins.
It runs the matching orchestrator with `rules` set to that one rule, and passes every enabled policy's merged options as `policies`.
A policy can therefore defer to another one, as the comma list rules defer to the plain-run threshold.
The Mermaid orchestrator loads on first use only, through one shared import, because loading Mermaid installs browser globals.

[`findingsForRule`](../src/diagnostics.ts) keeps the rule's own Diagnostics.
A Mermaid parse failure or Render Failure is reported once and re-attributed to each enabled Mermaid policy as `Cannot evaluate`.
The adapter emits every finding as a fatal remark message, then native lint comments remove suppressed ones before any edit is chosen.

[`plugin.test.ts`](../src/remark/plugin.test.ts) covers enabled and disabled settings, suppression and parse attribution.

## Shared prose analysis

How do prose policies reuse language work without reparsing the host tree?

```mermaid
flowchart LR
    AST[Paragraph and Text nodes]:::ingress --> View[data.language view]:::data
    View --> Projection[Lazy source projection]:::compute
    View --> Promise[One lazy sentence Promise]:::compute
    Promise --> NLP[Compromise analysis]:::infra
    NLP --> Sentences[Sentence models]:::data
    Sentences --> Rules[Prose policies]:::compute
    Projection --> Rules
    classDef ingress fill:#2563eb,stroke:#bfdbfe,color:#ffffff,stroke-width:2px
    classDef compute fill:#7c3aed,stroke:#ddd6fe,color:#ffffff,stroke-width:2px
    classDef data fill:#0f766e,stroke:#99f6e4,color:#ffffff,stroke-width:2px
    classDef infra fill:#475569,stroke:#cbd5e1,color:#ffffff,stroke-width:2px
```

[`DocumentContext`](../src/document/context.ts) indexes paragraphs and text nodes, then attaches one `data.language` view to each.
The view exposes projected text without starting NLP.
Its non-enumerable `sentences` getter dynamically loads Compromise and memoises one Promise per view.

[`LanguageView`](../src/document/language-view.ts) supplies sentence boundaries, word counts, clause signals and lexical cohesion cues.
These cues guide edits; they do not guarantee semantic topic boundaries.
The [paragraph planner](../src/prose/paragraph-plan.ts) owns policy-specific lexical grouping and budget-respecting break selection.
The document language model supplies sentences without depending on prose policy.

Projection maps decoded text back to original UTF-16 offsets, including escapes and entities.
Table paragraphs are excluded from running prose; blockquotes and explicit hard breaks remain lint-only for layout and promotion.
The punctuation policies also read headings and table cells.

Every edit is reparsed and compared with the original against the change its fixer declares.
[`edits.ts`](../src/document/edits.ts) proves that a layout edit keeps the tree and a glyph swap keeps its shape and every visible word.
A List Promotion must replace only its paragraph, and each policy's edits are also verified as one batch.
[`source-text.ts`](../src/document/source-text.ts) maps text nodes, separators and sentence spans back to source ranges.
It refuses any glyph that an entity or escape hides.

[`interpunct-runs.ts`](../src/document/interpunct-runs.ts) derives each Interpunct Run once.
The list policies and the stray-glyph policy therefore agree about which glyphs a list claims.
The [List Promotion builder](../src/prose/promotion.ts) slices item text from the source and declares the fragment the verifier must find.

## Mermaid analysis and split planning

The [Mermaid subsystem](../src/mermaid/README.md) selects actual fences from the host tree.
Mermaid's parser and theme engine are process-wide singletons, so [`analyzeMermaid`](../src/mermaid/analyze.ts) runs one job at a time.
Bounded caches reuse canonical parser results while diagnostics always reflect the current host tree.

Three policies read each fence:

| Policy | Reads | Threshold |
| --- | --- | --- |
| `mermaid/complexity-visual-score-acceptable-exceeded` | Canonical statistics | The Complexity Preset's acceptable score |
| `mermaid/contrast-text-below-aa` | Text surfaces of the Surface Analysis | 4.5:1, or 4.275:1 for a Host Default Surface |
| `mermaid/contrast-connectors-below-minimum` | Connector surfaces of the Surface Analysis | 3:1 |

Both contrast policies share one Surface Analysis per fence, built by [`analyzeSurfaces`](../src/mermaid/contrast/analysis.ts).
It renders nothing; it resolves what Mermaid would paint in each viewer mode from official parser models.
The Viewer Profile in [`viewer.ts`](../src/mermaid/contrast/viewer.ts) chooses each mode's theme and canvas, and for Material for MkDocs the host colours.
[`theme.ts`](../src/mermaid/contrast/theme.ts) accepts any theme the pinned engine defines, per SLOP-0044.
[`label-colour.ts`](../src/mermaid/contrast/label-colour.ts) applies the Label Colour Precedence, per SLOP-0049.
Theme resolution restores Mermaid's configuration whether it succeeds or fails.

A Split Plan is a verified recommendation, not an edit.
The [split planner](../src/mermaid/splitting/README.md) runs only above the acceptable score, and offers overview and detail sources after independent recoverability, emitted-source and information-loss checks.
Mermaid policies never edit diagram source.
Sequence diagrams are not split because graph extraction would discard message order.

## Failure propagation

What does a reader see when analysis cannot finish?

| Failure | Result | Implementation | Test |
| --- | --- | --- | --- |
| Mermaid syntax error | Each enabled Mermaid policy reports `Cannot evaluate`; that fence gets no other findings | [`diagnostics.ts`](../src/diagnostics.ts) | [`plugin.test.ts`](../src/remark/plugin.test.ts) |
| Unmodelled styling, theme or diagram family | An unauditable error, never a guessed ratio | [`analysis.ts`](../src/mermaid/contrast/analysis.ts) | [`analysis.test.ts`](../src/mermaid/contrast/analysis.test.ts) |
| A Connector that cannot be modelled | An unauditable connector error; the text audit continues | [`analysis.ts`](../src/mermaid/contrast/analysis.ts) | [`connectors.test.ts`](../src/mermaid/contrast/connectors.test.ts) |
| Invalid options, such as an incomplete viewer host | A thrown `TypeError`; remark reports `Cannot process file` and the CLI exits 2 | [`viewer.ts`](../src/mermaid/contrast/viewer.ts) | [`viewer.test.ts`](../src/mermaid/contrast/viewer.test.ts) |
| An edit that fails verification | No `fix` is offered and the finding stays | [`edits.ts`](../src/document/edits.ts) | [`edits.test.ts`](../src/document/edits.test.ts) |
| Edits that verify alone but not together | The first lands; the next round reports the rest again | [`context.ts`](../src/document/context.ts) | [`edits.test.ts`](../src/document/edits.test.ts) |
| A processing exception in fix mode | Nothing is written for that file | [`run.ts`](../src/cli/run.ts) | [`run.test.ts`](../src/cli/run.test.ts) |
| A concepts file that exists but cannot be read | The error propagates; only an absent file is optional | [`concepts.ts`](../src/document/concepts.ts) | [`concepts.test.ts`](../src/document/concepts.test.ts) |

Terms in Title Case, such as Surface Analysis and Connector, are defined in the [glossary](GLOSSARY.md).

## Event model: remark execution and fixes

When does lazy analysis run, and which findings may change source?

```mermaid
---
config:
  themeVariables:
    actorBorder: '#2563eb'
    actorLineColor: '#64748b'
    signalColor: '#64748b'
    noteBkgColor: '#7c3aed'
    noteTextColor: '#ffffff'
    noteBorderColor: '#ddd6fe'
---
sequenceDiagram
    participant H as Remark host
    participant A as Adapter
    participant D as DocumentContext
    participant R as Enabled rule
    participant C as Compromise
    participant S as Native suppression
    H->>A: Actual tree and source
    A->>D: createDocument with tree
    Note over D: Attach lazy node views
    loop Each enabled policy
        A->>R: Context and rule options
        opt Prose requests sentences
            R->>D: Read language sentences
            D->>C: Load and analyse on first read
            C-->>D: Memoised sentence models
            D-->>R: Shared sentence Promise
        end
        R-->>A: Diagnostics and optional edits
    end
    A->>S: Apply native lint comments
    S-->>A: Visible messages
    opt Fix enabled and visible edits remain
        A->>A: Apply one policy's verified edits
        A->>H: Reparse edited source
        H-->>A: Fresh tree
        Note over A,D: Repeat reporting until stable
    end
    A-->>H: Current tree and source
```

Suppression runs before the adapter selects fixes.
Each round applies the visible edits of one policy, the first in fix order that has any.
List promotions land before glyph swaps, and sentence layout lands last.

[`applyEdits`](../src/document/edits.ts) rejects overlapping ranges and applies edits from the end of the source.
The adapter reparses after each changed round and reports again until stable.
Its compiler returns the edited source, preserving unrelated formatting instead of serialising the entire Markdown tree.

## Data model: transient relationships

Which objects are shared during one analysed document revision?

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
    tertiaryColor: '#f1f5f9'
    textColor: '#0f172a'
---
erDiagram
    DocumentContext ||--|| Root : wraps
    Root ||--o{ Paragraph : indexes
    Root ||--o{ Text : indexes
    Paragraph |o--|| LanguageView : carries
    Text |o--|| LanguageView : carries
    LanguageView ||--o{ LanguageSentence : resolves
    DocumentContext ||..o{ Diagnostic : produces
    Diagnostic ||--o| TextEdit : offers
    classDef ingress fill:#2563eb,stroke:#bfdbfe,color:#ffffff,stroke-width:2px
    classDef compute fill:#7c3aed,stroke:#ddd6fe,color:#ffffff,stroke-width:2px
    classDef data fill:#0f766e,stroke:#99f6e4,color:#ffffff,stroke-width:2px
    class Root,Paragraph,Text ingress
    class DocumentContext,LanguageView compute
    class LanguageSentence,Diagnostic,TextEdit data
```

`LanguageSentence` is the sentence model from [`document/language-view.ts`](../src/document/language-view.ts).
Each view belongs to one paragraph or text node, and resolves zero or more sentences on demand.
Each diagnostic contains a rule identifier, message and absolute UTF-16 range; its optional edit contains a replacement range and text.
Diagnostics are returned results, not stored fields on `DocumentContext`.

Containment edges summarise descendants rather than immediate mdast parent relationships.

Each reporting round creates its own document context.
Node projections and language views live in context-local WeakMaps.
[`memoBySource`](../src/mermaid/parsing/engine.ts) bounds official parser-result caches and returns cloned values.
The adapter recomputes diagnostics from the actual tree; it has no cross-document diagnostic cache.
No database or message broker participates in these relationships.

## Project vocabulary lifecycle

How does an optional concepts file influence language analysis?

```mermaid
---
config:
  themeVariables:
    actorBorder: '#2563eb'
    noteBkgColor: '#7c3aed'
    noteTextColor: '#ffffff'
    noteBorderColor: '#ddd6fe'
---
sequenceDiagram
    participant R as Prose policy
    participant L as LanguageView
    participant V as Context vocabulary
    participant F as Working directory
    participant N as Compromise document
    R->>L: Request sentences
    L->>V: Resolve shared lazy vocabulary
    V->>F: Read CONCEPTS.md
    F-->>V: Markdown or absent file
    V->>V: Parse defined headings
    V-->>L: Noun vocabulary snapshot
    L->>N: Parse prose and tag literal domain phrases
    N-->>L: Sentence models and lexical cues
    L-->>R: Memoised sentence Promise
    Note over V,N: No global dictionary mutation
```

[`concepts.ts`](../src/document/concepts.ts) uses `VFile.cwd` through the adapter.

Direct `createDocument` callers can pass `cwd`, which defaults to the process working directory.
Only that directory's `CONCEPTS.md` is inspected; there is no ancestor search.

The first sentence request reads the file, and every view in that context shares its vocabulary snapshot.
Fresh contexts, including fixer rounds, read a fresh snapshot when requested.
Absent files yield an empty vocabulary; other file-access failures propagate.
Mermaid-only runs and unrequested language views do not read concepts or load NLP.

Definitions use a level-two or deeper heading followed immediately by a paragraph.
Inline formatting is removed, whitespace is normalised and matching is case-insensitive.
Titles, fenced examples, tables and definition prose do not become vocabulary.
List-only glossaries and implicit aliases are not extracted; document each alias as its own entry.

Terms become nouns in each Compromise sentence document through literal lookup and tagging.
The global dictionary stays unchanged because Compromise's lexicon constructor argument calls its global `addWords` internally.
Definitions enrich lexical guidance rather than teaching semantic meaning or adding a lint policy.
Word budgets still count visible whitespace-delimited words; a multiword term is not counted as one word.
