# Mermaid split-planning architecture

The planner recommends an overview and detail diagrams for a Mermaid diagram that exceeds its readability target.
It offers a plan only after independently verifying recoverable facts, emitted source and declared information loss.
It never replaces the authored Markdown or applies an automatic diagram edit.

Read the [Mermaid subsystem](../README.md) for parsing and policy dispatch and the [package architecture](../../../docs/ARCHITECTURE.md) for shared models.

## Architecture

Which parts produce a candidate, and which parts verify it?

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
    I[Split coordinator]:::input --> G[Work graph]:::data
    G --> P[Bounded planning search]:::logic
    P --> S[Grouping strategies]:::logic
    S --> P
    P --> Q[Overview projections]:::logic
    P --> E[Plan assembly and emission]:::logic
    Q --> E
    E --> V[Independent verifier]:::verify
    V --> O[Plan or refusal]:::data
    classDef input fill:#c3affd29,stroke:#c3affd,stroke-width:2px
    classDef logic fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
    classDef data fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
    classDef verify fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
```

[`index.ts`](index.ts) owns family eligibility, graph/statistics agreement, mesh/star alternatives and final acceptance.
It receives Mermaid source and the complexity configuration from the calling policy.
It refuses unsupported families, concurrent state regions and sequence diagrams whose ordered semantics cannot be represented by this graph contract.

| Folder | Responsibility |
| --- | --- |
| [`graph/`](graph/model.ts) | Work graph, ordering, reachability, library adapters and ownership |
| [`planning/`](planning/search.ts) | Contracts, candidate checks, ranking, partitions and bounded search |
| [`strategies/`](strategies/regions.ts) | Author regions, entities, patterns, sibling leaves and communities |
| [`projection/`](projection/quotient.ts) | Folded relationships, overview shape, loss and measurements |
| [`labels/`](labels/groups.ts) | Pure text grammar, graph ranking, group names and stub context |
| [`presentation/`](presentation/assemble.ts) | Overview/detail assembly, Mermaid emission and list/matrix alternatives |
| [`validation/`](validation/contract.ts) | Independent membership, labels, recovery, loss and source checks |

## Planning sequence

How does one source reach an accepted plan or a refusal?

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
    participant C@{ "type": "boundary" } as Complexity policy
    box rgba(195, 175, 253, 0.16) Input
        participant I@{ "type": "control" } as Split coordinator
    end
    box rgba(88, 209, 229, 0.16) Data
        participant P@{ "type": "entity" } as Parsers and work graph
    end
    box rgba(233, 178, 106, 0.16) Logic
        participant S@{ "type": "control" } as Planner and emitter
    end
    box rgba(242, 160, 203, 0.16) Verify
        participant V@{ "type": "control" } as Contract verifier
    end
    C->>I: splitOutcome with source and targets
    I->>P: Extract statistics and eligible graph
    P-->>I: Canonical facts and measurements
    I->>I: Reject ineligible or already-small inputs
    loop Candidate ladders until a plan passes
        I->>S: planWork with strategy order
        S->>S: Rank groups and measure folded projections
        S->>S: Emit overview and bounded detail plans
        S-->>I: Candidate build or refusal
        I->>I: Reject dense meshes and unsuitable stars
        I->>V: Verify surviving build
        V-->>I: Violations or success
    end
    I-->>C: Verified plan, alternative, or refusal
```

The search tries whole lanes before staged lanes, then relaxes structural protections only when earlier attempts fail.
Author regions are preferred where present.
Other strategies each preserve one of these structures:

- decision regions
- entity ownership
- chain stages
- twins
- sibling leaves
- connected communities

Ranking and identifier ordering are deterministic.
Details may split once more; `MAX_DEPTH = 2` bounds recursive planning.
The first candidate ladder passing structural eligibility and the independent contract is offered.

Dense meshes can produce an adjacency matrix; unsuitable leaf stars can produce a list.
These alternatives are generated from the complete original graph rather than a discarded candidate.

## Graph libraries and the accepted trade-off

[`graph/directed.ts`](graph/directed.ts) uses headless Cytoscape for multigraph storage, degree, traversal, connectivity and complete-link clustering.
Styling is disabled, data is added without layout, and temporary cores are destroyed after use.
[`graph/flow-regions.ts`](graph/flow-regions.ts) uses Stately for dominators.
[`graph/ownership.ts`](graph/ownership.ts) uses Stately's strongly connected components and compound hierarchy queries.
Mermaid-specific folding policy, source projection and verification remain local.

Dense grouping uses binary adjacency distance with complete-link clustering.
Every cross-pair in a merge must be adjacent, so each resulting group is a clique, but groups are disjoint.
This does not enumerate every overlapping maximal clique.
Natural vertex order fixes tie ordering; a future clique enumerator could restore overlapping candidate coverage at additional implementation or dependency cost.
Keep this trade-off visible at the adapter's call site when changing grouping behaviour.

## Independent verification sequence

How can the verifier reject a plausible but incorrect producer result?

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
        participant I@{ "type": "control" } as Split coordinator
    end
    box rgba(242, 160, 203, 0.16) Verify
        participant V@{ "type": "control" } as Contract verifier
    end
    box rgba(88, 209, 229, 0.16) Data
        participant O@{ "type": "entity" } as Original work graph
        participant P@{ "type": "boundary" } as Official parsers
    end
    I->>V: Build with plan, covers and snapshots
    V->>O: Derive expected membership and original facts
    O-->>V: Nodes, edges, rows, regions and markers
    V->>V: Check labels, attributes and detail recovery
    V->>V: Recount declared reachability and marker loss
    loop Every emitted overview and detail
        V->>P: Reparse source and compare graph facts
        P-->>V: Canonical round-trip result
    end
    V-->>I: Violations or empty success list
```

Expected facts must be derived independently from the producer's reductions.
Checks cover these facts:

- partition membership
- labels
- edge attributes
- protected regions
- boundary stubs
- rows
- Row Diagram relationships and Name Stubs
- marker transitions
- emitted-source round trips

Nested detail builds carry their own evidence and are checked with the outer result.

## Row diagrams

Where do ER attributes and class members go when the overview drops them?

Rows of kept nodes move to Row Diagrams, built by `rowDetailsOf` in [`presentation/detail.ts`](presentation/detail.ts).
Each Row Diagram holds one relationship neighbourhood and stays within the split target:

- **Seeds are the most related entities.**
  The unplaced entity with the highest degree starts a diagram, ties in natural order.
- **Growth follows relationships only.**
  The next member is the unplaced entity with the most relationships to the members, then the one leaving the fewest nodes drawn.
- **Every relationship of a member is kept.**
  Cardinality and label are unchanged, including relationships to entities outside the diagram.
- **Outside ends are Name Stubs.**
  An entity outside the diagram is declared by name with no rows, so the reader sees where the diagram links off.
- **Isolated entities pack together.**
  Entities with no relationship share a diagram only with each other.

- **Every row is drawn.**
  A split plan never drops detail.
  Row Diagrams draw the rows of every node that no detail draws with its rows.
  That includes the members of a detail too dense to carry them.
- **One entity too large alone stands over the target.**
  Its rows and relationships get a Row Diagram of their own, marked `overTarget`; an entity's rows never split across diagrams.

The verifier rejects any row drawn in no diagram, and checks that an over-target Row Diagram holds one entity and is really over the target.
A lollipop interface is no entity, so a Row Diagram draws no edge to it.
The verifier rederives each diagram's relationships and stubs from the original graph.
It checks every relationship of a member is drawn in at least one Row Diagram.
`loss` explicitly records:

- additional reachable pairs
- dropped rows
- merged markers
- reversed overview edges
- per-tier reachability changes

Overview folding can imply new paths, but details must retain the original facts required by the contract.

## Main contracts

The types live in [`planning/state.ts`](planning/state.ts) and [`graph/model.ts`](graph/model.ts).
They are transient planning values, not persisted records.

| Value | Meaning |
| --- | --- |
| `WorkGraph` | Canonical graph with indexed nodes, regions, markers and measured facts |
| `Partition` | Current groups plus node/region-to-group lookup maps |
| `Build` | Plan with original work, coverage witnesses, tier snapshots and nested builds |
| `SplitPlan` | Groups, overview source, detail sources, row details, measurements, ladder and loss |
| `SplitOutcome` | Verified plan or null, refusal reason, violations and optional list/matrix alternative |

Tier identifiers `T1` through `T6` describe progressive presentation and folding choices.
They are plan metadata and specialised verification discriminators, not independent public rules.
The complexity policy formats the accepted plan into a diagnostic; it does not apply it to the Markdown tree.

## Verification

Run the [package checks](../../../docs/CONTRIBUTING.md#verify-the-change) on Bun and Node.
Exercise multiple fences and the realistic [input corpus](../fixtures/multiple-diagrams.md) and [revised corpus](../fixtures/multiple-diagrams-fixed.md).
When changing scoring, grouping, labels, serialization or contract checks, compare complete outcomes including emitted source, loss, ladders, alternatives and refusals.
Preserve facts across corpus revisions and record any diagram-family change required by a renderer limitation.
