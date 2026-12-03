# SLOP-0010: Fixes splice source ranges and the adapter never stringifies the tree

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25 |
| **Summary** | An edit replaces a source range, the compiler returns the edited source, and rounds repeat until no edit remains |
| **Tags** | fixing, architecture |
| **Relates to** | Depends on [SLOP-0001](0001-host-tree-is-the-document.md) (ranges are addressed through the offsets the parsed tree supplies)<br>Depended on by [SLOP-0012](0012-every-edit-is-verified-before-it-is-exposed.md) (one spliced range is cheap to verify) |
| **Enforced in** | src/document/edits.ts, whose applyEdits rejects overlapping ranges and splices from the end of the source<br>src/remark/plugin.ts, which reparses after each changed round and replaces the compiler with one that returns the edited source<br>src/remark/plugin.test.ts, which requires headings, code, CRLF, frontmatter offsets and untouched bytes to survive fixes |

## Decision

### The lens

#### Given

a policy wants to change a small part of a document inside a remark host whose default output path stringifies the tree

#### We prefer

splicing replacement text built from source slices into the original string and compiling that string, over editing the tree and serialising it with remark-stringify

#### Because

every byte outside an edit is preserved by construction, so the diff is exactly the fix and the package coexists with any formatter

#### Unless

no source slice can express the change, in which case the policy offers no edit rather than generating markup

## Consequences

### Pros

- Fix diffs are minimal and reviewable.
- Mermaid fences and unrelated Markdown are never rewritten by a generic serializer.

### Cons

- Each fixer reasons about offsets, escapes, indentation and line endings itself.
- Overlapping edits cannot combine in one round and wait for the reparse.
- Replacing the compiler in fix mode overrides any serializer the host configured.
