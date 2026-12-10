# Teach project vocabulary

Use a Concepts File to identify domain phrases as nouns during prose analysis.
This lexical guidance does not enforce terminology or change word budgets.

## Define terms in the working directory

Create `CONCEPTS.md` in the remark VFile's working directory:

```markdown
## Work Bundle

A durable group of related tasks.

## Dispatch Record

A recorded handoff between workers.
```

Use a level-two or deeper heading immediately followed by a paragraph.
Define an alias as a separate heading entry.
Tables and list-only definitions are not extracted.

## Find the Concepts File

Each entry point hands a working directory to the Document Context, which reads exactly one path inside it.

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
flowchart LR
    CLI["`Slopstopper CLI
    process directory`"]:::entry --> CWD
    RC["`remark plugin
    VFile.cwd`"]:::entry --> CWD
    API["`Document API
    cwd option`"]:::entry --> CWD
    CWD[Working directory]:::analysis --> F@{ shape: doc, label: "CONCEPTS.md" }
    F:::file --> T["`Heading terms
    when the file exists`"]:::analysis
    F --> E["`Empty vocabulary
    when it is missing`"]:::analysis
    classDef entry fill:#c3affd29,stroke:#c3affd,stroke-width:2px
    classDef file fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
    classDef analysis fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
```

The CLI reads `CONCEPTS.md` from the directory it runs in, not from each linted file's folder.
Run at the repository root, `slopstopper docs/guide.md` reads the root `CONCEPTS.md`.
The remark plugin uses `VFile.cwd`, which remark sets to the process working directory unless the host supplies another.
A direct `createDocument(source, {cwd})` call uses its supplied directory, or the process working directory by default.

There is no ancestor-directory search and no fallback name.
A `GLOSSARY.md`, or a `CONCEPTS.md` in a parent or sibling folder, is never read.

## Point at another vocabulary file

No CLI flag and no plugin option names a Concepts File.
The working directory is the only selector:

| Entry point | Choose the directory |
| --- | --- |
| Slopstopper CLI | Run the command from the directory that holds `CONCEPTS.md` |
| remark plugin | Give each VFile a `cwd` that holds `CONCEPTS.md` |
| `createDocument` | Pass `{cwd}` as the second argument |

To reuse a glossary kept under another name, keep `CONCEPTS.md` beside it with the same headings.

## Keep definitions local

The first sentence request loads one vocabulary snapshot per Document Context.
A fresh context can observe a changed Concepts File.
Missing files are optional, while other read errors remain visible.

## See which rules the terms reach

Only heading terms are imported, and each becomes a lowercase noun phrase in that context's language view.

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
flowchart LR
    F@{ shape: doc, label: "CONCEPTS.md" } --> H[Headings with a paragraph]:::file
    F:::file
    H --> L[Noun lexicon]:::analysis
    L --> V[Compromise language view]:::analysis
    V --> S1[Sentence layout]:::rules
    V --> S2[Sentence word budget]:::rules
    V --> S3[Paragraph sentence budget]:::rules
    classDef file fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
    classDef analysis fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
    classDef rules fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
```

Definitions and fenced examples are excluded.
Compromise tags literal matching phrases as nouns without changing shared global vocabulary.
Those tags steer sentence boundaries, clause estimates and the lemmas behind topic-break hints.
Each visible word still counts towards a sentence budget.

See the [Document API](../reference/document-api.md) to supply `cwd` from a library caller.
