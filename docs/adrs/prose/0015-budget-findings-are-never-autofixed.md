# SLOP-0015: Sentence and paragraph budget findings are reported and never autofixed

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25 |
| **Summary** | The word and sentence budget policies have no fixer, because shortening or breaking prose is a decision about meaning |
| **Tags** | rules, scope |
| **Relates to** | Depends on [SLOP-0012](../api/0012-every-edit-is-verified-before-it-is-exposed.md) (verification forbids the word changes a length fix would need)<br>Extended by [SLOP-0016](0016-sentence-budget-finding-estimates-clauses.md) (the sentence finding estimates clauses to guide a split)<br>Extended by [SLOP-0017](0017-paragraph-budget-finding-suggests-breaks.md) (the paragraph finding suggests where to break) |
| **Enforced in** | src/prose/rules/sentence-word-budget-exceeded.ts and src/prose/rules/paragraph-sentence-budget-exceeded.ts, which return diagnostics with no fix<br>src/rules.ts, where FIXABLE_RULE names sentence-one-per-line alone<br>RULES.md, whose policy table lists no automatic edit for either budget |

## Decision

### The lens

#### Given

a sentence exceeds its word budget or a paragraph exceeds its sentence budget

#### We prefer

reporting the finding with guidance for a human or an agent to rewrite, over any mechanical split, trim or paragraph break

#### Because

every shortening changes words and every break decides which sentences belong together, and both are choices about meaning

#### Unless

never

## Consequences

### Pros

- Fix mode never rewrites meaning.

### Cons

- A fix run can finish with findings left, so the run still fails until someone edits.
- The quality of the rewrite depends entirely on how well the finding's message guides it.
