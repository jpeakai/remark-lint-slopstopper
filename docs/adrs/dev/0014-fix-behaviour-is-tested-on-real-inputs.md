# SLOP-0014: Fix behaviour is proven by real-input tests of edits, refusals and stability

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25 |
| **Summary** | A fixer change is tested for its edit, untouched bytes, refusals, recheck and idempotence, with no mocks |
| **Tags** | testing, fixing |
| **Relates to** | Tests [SLOP-0011](../api/0011-a-fixer-refuses-when-unsure.md) (each refusal is pinned by a test whose output equals its input)<br>Tests [SLOP-0012](../api/0012-every-edit-is-verified-before-it-is-exposed.md) (tests assert the words, structure and surrounding bytes an edit must keep) |
| **Enforced in** | CONTRIBUTING.md, under Add an automatic edit deliberately<br>CODING_STANDARDS.md, whose tenets forbid mocks and tautological tests<br>src/remark/plugin.test.ts, which runs fixes through a real remark processor and checks stable output<br>bunfig.toml, whose coverageThreshold fails bun run test below 90 percent per file |

## Decision

### The lens

#### Given

a change touches how any policy fixes prose

#### We prefer

tests that run the real remark processor on real and hostile inputs, over example tests of the happy path alone.
They assert the targeted edit, the untouched bytes, each refusal, the recheck and a second run that changes nothing

#### Because

a fixer's worst bug is a meaning change on input nobody wrote a fixture for, and each hostile case found becomes a named test

#### Unless

never

## Consequences

### Pros

- A regression in a fixer fails a named test before it reaches a document.
- Tests exercise remark, the adapter and suppression together, as a consumer runs them.

### Cons

- Running a real processor makes the suite slower than unit tests of the fix function alone.
- Hostile inputs are only as good as the cases someone thinks of, since no generated inputs explore the rest.
