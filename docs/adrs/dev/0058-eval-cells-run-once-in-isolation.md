# SLOP-0058: Each eval Cell runs once, in its own copy of the checkout

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-06 |
| **Summary** | An eval Cell repairs a fresh copy of the checkout in parallel with other Cells, runs once with no repeats, and records one Eval History row whether it passes or fails |
| **Tags** | examples, evals, harness |
| **Relates to** | Depends on [SLOP-0057](0057-repair-runs-use-automatic-approval.md) (every Cell uses the same approval mode, so a result measures the skill and the linter)<br>See also [SLOP-0059](0059-reviewers-annotate-runs-in-the-history.md) (reviewers annotate runs, so observations accumulate across samples)<br>See also [SLOP-0060](0060-raw-cells-have-no-profile-check.md) (a raw Cell stages no skill and has no profile check)<br>See also [SLOP-0061](0061-eval-rows-read-session-metrics-from-the-session-log.md) (each Cell's row reads its Session Metrics from the session log) |
| **Enforced in** | examples/scripts/evals/workspace.ts, which copies every tracked and unignored file and links node_modules, never as a git worktree<br>examples/scripts/evals/run-shell.ts, which runs Cells in parallel, refuses --inplace for a Shell whose Cells share an example, and appends a row for every Cell<br>examples/scripts/README.md, which documents the eval runner |

## Decision

### The lens

#### Given

a Shell can hold several Cells of one example, such as the same example under two Harnesses, and each Cell writes that example's `diagram-fixed.md`

#### We prefer

a fresh copy of the checkout per Cell, run in parallel, over repairing the checkout in place one Cell at a time.
`--inplace` stays for a Shell whose Cells each own a different example

#### Because

Cells of one example then never collide, and a Shell finishes in the time of its slowest batch.
Every Cell judges exactly the code and skill the checkout holds

#### Unless

a copy grows too large to make per Cell, or a Cell must see another Cell's output, in which case Cells share a workspace

### No repeats

Each Cell runs once.
A failed Cell is a defect in the skill or the linter to fix, not noise to average away.
Its row is kept, and the Cell is rerun after the fix under the same id.

## Consequences

### Pros

- Overlapping Cells run at once without touching each other or the checkout.
- Every Cell leaves its repair, report, renders and agent log for review.
- Rows of one Cell id compare across changes by their revisions.

### Cons

- Repairs from isolated Cells are not on the documentation site until they are reviewed and promoted.
- Each Cell copies the tracked tree, a few megabytes.
