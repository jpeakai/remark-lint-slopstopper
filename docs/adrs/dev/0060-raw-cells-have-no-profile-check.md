# SLOP-0060: A raw eval Cell stages no skill and has no profile check

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-06 |
| **Summary** | A raw Cell runs the bare Harness and model with no staged skill, no skill guidance in its prompt and no design profile, and its row has no profile check |
| **Tags** | examples, evals, harness |
| **Relates to** | Extends [SLOP-0058](0058-eval-cells-run-once-in-isolation.md) (a raw Cell is one more Flavour of an isolated Cell) |
| **Enforced in** | examples/scripts/evals/cell.ts, which stages no skill or profile for a raw Cell and records no skill revision<br>examples/scripts/repair.ts, which refuses a raw run with a skill or a profile and leaves the skill prompt out<br>examples/scripts/postchecks.ts, which leaves the profile check out when a run has no profile<br>examples/skill-prompt.md, the skill guidance only a skilled run reads |

## Decision

### The lens

#### Given

the raw Flavour measures what a Harness and model do with the linter's Diagnostics alone.
The profile check holds each fence to the staged skill's printed outputs, which a raw agent never sees

#### We prefer

leaving the profile check out of a raw Cell, so it passes on family, fresh, lint, renders and scope.
We prefer it over holding raw fences to a default profile, or recording an advisory result

#### Because

a check against outputs the agent was never shown would fail nearly every raw Cell and measure nothing about the repair

#### Unless

raw rows turn out to need a colour measure to compare against skilled ones, in which case a later record adds one

### The prompt splits in two

`examples/fix-prompt.md` is the guidance every run reads, and names no skill.
`examples/skill-prompt.md` holds the skill and its fence contract, and only a skilled run reads it.

## Consequences

### Pros

- A raw row measures the bare model, with nothing of the skill in its prompt or its workspace.
- The skill's guidance lives in one file, apart from the guidance every run shares.

### Cons

- A raw row has one check fewer, so its pass rate is not directly comparable with a skilled row's.
