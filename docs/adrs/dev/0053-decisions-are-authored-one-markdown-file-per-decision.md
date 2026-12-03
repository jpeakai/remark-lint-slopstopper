# SLOP-0053: Decisions are one markdown file each, filed by area in one number sequence, and a superseded record moves aside

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-03 |
| **Summary** | Each decision is docs/adrs/AREA/NNNN-slug.md, numbered in one sequence across the dev, prose, mermaid and api areas, and a superseded record moves to docs/adrs/superseded/ |
| **Tags** | tooling, records |
| **Relates to** | - |
| **Enforced in** | docs/adrs/dev/, docs/adrs/prose/, docs/adrs/mermaid/ and docs/adrs/api/, one file per accepted decision<br>docs/adrs/superseded/, which holds each record a later decision superseded<br>docs/adrs/README.md, which lists the accepted records by area and the superseded ones apart<br>docs/adrs/TEMPLATE.md, the shape of a new record |

## Decision

### The lens

#### Given

Agents and contributors read the decision records to learn what is true about the project.
A record a later decision replaced, or a number kept only to hold its place, sits beside the records that hold, and each one must be read and discounted.
The decisions fall into four kinds: how the project is developed, what the prose rules check, how Mermaid diagrams are analysed, and what the library and CLI offer their consumers.
No script, gate or derived view reads the records as data.

#### We prefer

one markdown file per decision, authored directly with a metadata table, the Given, We prefer, Because and Unless lens and its consequences, filed under the area it governs: `dev`, `prose`, `mermaid` or `api`.
The records are numbered in one sequence across the areas, so an id names one record wherever it is filed.
A change of mind is a new record that supersedes the old one, both records say so, and the superseded record moves to `docs/adrs/superseded/`.
The set was rebased once, on 2026-12-03, to hold only the decisions that stood, renumbered without gaps.
We prefer this over one flat directory holding superseded and placeholder records beside accepted ones, or a separate number sequence per area.

#### Because

a reader looking for what is true opens the area it concerns and finds nothing to discount, while a superseded record stays one link away for its reasoning.
The markdown is what readers and agents read, so authoring it directly needs no render step.

#### Unless

a script, gate or derived view comes to read the records as data, in which case typed YAML sources earn a generator again, or a decision fits none of the four areas, in which case it gets an area of its own

## Consequences

### Pros

- An agent reading an area directory reads only decisions that hold.
- A decision is written and reviewed in the file a reader opens, with no regenerate step.
- A superseded record keeps its reasoning, out of the way of what is true.

### Cons

- The rebase renumbered every record, so an id quoted before 2026-12-03 may name a different decision; git history maps the old ids to the new.
- The adr skill's audit reads records only directly inside docs/adrs/, so it does not check the area directories.
