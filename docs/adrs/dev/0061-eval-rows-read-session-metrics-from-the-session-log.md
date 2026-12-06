# SLOP-0061: An eval row reads its session metrics from the Harness's session log

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-06 |
| **Summary** | Each Cell copies its agent's session log into its evidence and fills its row's tokens, cost, threads and reviewer decisions from that log alone; anything the log cannot account for stops the Cell |
| **Tags** | examples, evals, harness |
| **Relates to** | Extends [SLOP-0058](0058-eval-cells-run-once-in-isolation.md) (a Cell's row gains its Session Metrics)<br>See also [SLOP-0057](0057-repair-runs-use-automatic-approval.md) (the reviewer whose decisions each row now lists) |
| **Enforced in** | examples/scripts/evals/sessions/capture.ts, which copies the log from its derived path into the Cell's evidence<br>examples/scripts/evals/sessions/claude.ts and codex.ts, which read each Harness's log into threads and pair every spawn with its transcript<br>examples/scripts/evals/prices.toml and prices.ts, the local price snapshot and its unbilled reviewer models<br>examples/scripts/evals/rollup.ts, which rolls the threads into the row |

## Decision

### The lens

#### Given

a Cell's cost and effort exist only in the Harness's own session log.
Claude Code writes it under its config folder at a path derived from the session id the runner mints.
Codex writes one rollout per thread under the run's private home.
Subagents and the Codex reviewer each run in a thread of their own

#### We prefer

copying the log into the Cell's evidence and reading every metric from it.
Each thread is priced at its own model's rates from a local snapshot, and each subagent is paired with the spawn that started it.
We prefer it over estimating from wall time, trusting a total the CLI prints, or skipping what does not parse

#### Because

a figure the evidence cannot reproduce cannot be compared across runs.
A gap, a spawn with no transcript or a transcript no spawn names, would bill work the evidence never shows

#### Unless

a Harness stops writing a session log that accounts for its own threads, in which case that Harness's rows cannot carry Session Metrics

### What stops a Cell

- A session log missing from its derived path.
- A spawn without a transcript, or a transcript no spawn names.
- A model with no price, which is never priced as zero.
- A reviewer decision or outcome the parser does not know.

### The reviewer is not billed

Codex's automatic reviewer runs as a thread on `codex-auto-review`, which is not billed.
`prices.toml` declares it unbilled, so its tokens are kept apart and cost nothing.
A reviewer thread on any model not declared unbilled stops the Cell.

## Consequences

### Pros

- Every cost and token figure in a row can be recomputed from the evidence beside it.
- A row lists each command the reviewer approved or refused, so SLOP-0057's trust in that reviewer can be audited.

### Cons

- A new CLI release that changes its log format stops Cells until the parser learns it.
- Prices change only when someone updates the snapshot.
