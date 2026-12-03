# SLOP-0002: Whole-document data is derived once per round on a shared DocumentContext

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25 |
| **Summary** | Every enabled policy in a reporting round reads one DocumentContext, so derived data is computed once and agrees |
| **Tags** | architecture, rules |
| **Relates to** | Depends on [SLOP-0001](../api/0001-host-tree-is-the-document.md) (the context wraps the host tree of the round)<br>Extended by [SLOP-0003](../prose/0003-lazy-language-view-on-nodes.md) (language analysis is the costliest data the context shares)<br>See also [SLOP-0008](0008-shared-code-groups-by-the-data-it-takes.md) (the context says what a rule is handed, and that record says where code reading it lives) |
| **Enforced in** | src/remark/plugin.ts, whose reporter builds one DocumentContext per round and passes it to every configured policy<br>src/document/context.ts, where projections and language views are memoised in context-local WeakMaps<br>src/prose/analyze.ts, which hands the same context to every enabled prose rule |

## Decision

### The lens

#### Given

several policies need data derived from the whole document or from the same node, such as projections, sentences or interpunct runs

#### We prefer

deriving that data at most once per reporting round on a DocumentContext every policy receives, over each policy computing what it needs

#### Because

shared data makes the agreement between policies structural, and a fix round starts from a fresh context so no stale result survives an edit

#### Unless

the data is local to one policy, which keeps it inside that policy's module

## Consequences

### Pros

- Three prose policies reading one paragraph share one projection and one sentence analysis.
- A policy module reads as context in, diagnostics out.

### Cons

- Each fix round rebuilds the context, so derived data is recomputed after every applied edit.
- Anything added to the context becomes a contract every policy and direct caller of createDocument can rely on.
