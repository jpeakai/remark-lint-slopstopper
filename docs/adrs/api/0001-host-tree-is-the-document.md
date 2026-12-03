# SLOP-0001: Every policy reads the mdast tree the remark host already parsed

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25 |
| **Summary** | The adapter hands the host's own tree to createDocument, and only string callers parse, once, with the shared parser |
| **Tags** | parsing, architecture |
| **Relates to** | Depended on by [SLOP-0010](0010-edits-splice-source-never-stringify.md) (an edit addresses source through the offsets the tree carries)<br>Depended on by [SLOP-0002](../dev/0002-shared-document-context-per-round.md) (the shared context wraps the one tree of the round) |
| **Enforced in** | src/remark/plugin.ts, whose reporter passes the host tree and VFile source to createDocument<br>src/document/context.ts, whose createDocument parses with remark-parse, GFM and frontmatter only when no tree is given<br>src/remark/plugin.test.ts, which requires fresh diagnostics for identical source in different host trees |

## Decision

### The lens

#### Given

several policies need to know which bytes are prose and which are structure, and the remark host has already parsed the file

#### We prefer

reading the host's actual mdast tree through one DocumentContext, over each policy reparsing the source or scanning raw lines

#### Because

the tree carries any edits earlier plugins made, and node types give every policy the same exemptions for code, tables and frontmatter

#### Unless

a policy needs bytes the tree loses, such as original spacing or escapes.
It then reads the source through node offsets and the projection

## Consequences

### Pros

- Exemptions are consistent across every policy, because they come from node types rather than heuristics.
- A plugin earlier in the remark chain changes what every policy sees, with no second parse.

### Cons

- The package depends on the unified parser family and its tree types.
- A policy must map tree positions back to source offsets before it can propose an edit.
