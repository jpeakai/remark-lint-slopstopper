# SLOP-0011: A fixer offers no edit whenever the input is ambiguous

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25 |
| **Summary** | An unfixable case leaves the source untouched and the finding reported, never a best guess |
| **Tags** | fixing, safety |
| **Relates to** | Extended by [SLOP-0012](0012-every-edit-is-verified-before-it-is-exposed.md) (verification withdraws an edit on behalf of a fixer that did not refuse)<br>Tested by [SLOP-0014](../dev/0014-fix-behaviour-is-tested-on-real-inputs.md) (each refusal is pinned by a test whose output equals its input)<br>Depended on by [SLOP-0018](../prose/0018-em-dash-becomes-parentheses-or-colon.md) (the em-dash fixer refuses every shape outside two)<br>Depended on by [SLOP-0019](../prose/0019-comma-run-of-code-spans-is-a-hidden-list.md) (the fixer refuses a run mid-sentence, without a lead-in, or opening inside markup) |
| **Enforced in** | src/prose/rules/sentence-one-per-line.ts, which attaches no edit inside a blockquote, beside a hard break or at an encoded space<br>every fix in src/prose/rules, which returns a finding without an edit for a shape it cannot rewrite with certainty<br>src/prose/analyze.test.ts, which requires blockquotes, hard breaks and a split that would create a list to stay lint-only<br>RULES.md, which documents each policy's fixer limits |

## Decision

### The lens

#### Given

a fixer cannot be sure its rewrite keeps the author's meaning

#### We prefer

reporting the finding without an edit, over applying the most likely rewrite

#### Because

the finding still fails the run, so a human sees the case, while a wrong fix hides it permanently

#### Unless

never

## Consequences

### Pros

- An applied fix can be trusted without reading the diff line by line.

### Cons

- Some fixable prose stays reported until a human edits it.
- Each fixer carries a list of refusal conditions that grows with every hostile case found.
