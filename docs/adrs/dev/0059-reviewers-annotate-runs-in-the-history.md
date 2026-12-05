# SLOP-0059: Reviewers annotate eval runs with their own history rows

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-06 |
| **Summary** | A reviewer's observation of a run is a new Eval History row of kind annotation that names the run's dir and carries a hashed copy of its evidence, and every row names its kind |
| **Tags** | examples, evals, harness |
| **Relates to** | Extends [SLOP-0058](0058-eval-cells-run-once-in-isolation.md) (a single run is one sample, so observations must accumulate across runs) |
| **Enforced in** | examples/scripts/evals/history.ts, which types run and annotation rows and refuses a row without a known kind<br>examples/scripts/evals/annotate.ts, which copies and hashes a run's evidence and appends the annotation row<br>examples/scripts/evals/cell.ts, which keeps each run's repair and report in its own directory<br>examples/scripts/README.md, which documents eval:annotate |

## Decision

### The lens

#### Given

a run can pass every post-check and still show a weakness a reviewer sees, such as a sequence diagram split into too few fences.
One run is one sample, so only an observation that repeats across runs is worth steering a skill on

#### We prefer

an append-only annotation row in the Eval History, naming its run's dir and copying its evidence.
We prefer it over editing the run's row or keeping notes elsewhere

#### Because

a run row stays the measurement it was, and tags counted per Cell id show which observations repeat.
The hashed copy keeps the evidence traceable after its Cell directory is gone

#### Unless

annotations grow into their own workflow, such as many reviewers reconciling verdicts, in which case they move to a store built for it

### Every row names its kind

A row is a `run` or an `annotation`, and a reader refuses a row without a known kind, never guessing one.

## Consequences

### Pros

- Observations accumulate into patterns without touching a measurement.
- Each annotation's evidence is a copy whose hashes prove what was judged.

### Cons

- A reader must join an annotation to its run by dir.
- Rows written before this record need their kind added once.
