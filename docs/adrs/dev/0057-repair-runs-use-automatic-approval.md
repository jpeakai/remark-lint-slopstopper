# SLOP-0057: Every repair run uses the Harness's automatic approval with its sandbox on

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-06 |
| **Summary** | A repair run keeps the Harness's sandbox on and lets its automatic reviewer approve or refuse each command that needs to leave it, with no flag to choose otherwise |
| **Tags** | examples, harness, evals |
| **Relates to** | See also [SLOP-0058](0058-eval-cells-run-once-in-isolation.md) (every eval Cell runs under this approval mode)<br>See also [SLOP-0061](0061-eval-rows-read-session-metrics-from-the-session-log.md) (each row lists this reviewer's decisions) |
| **Enforced in** | examples/scripts/claude-agent.ts, whose settings keep the sandbox on, allow unsandboxed commands and launch in the auto permission mode<br>examples/scripts/codex-agent.ts, which launches codex exec with --approve-for-me<br>examples/scripts/README.md, which documents the one approval mode per Harness |

## Decision

### The lens

#### Given

a repair often needs a browser that a strict sandbox refuses, and an eval matrix multiplies every run axis by every other

#### We prefer

one approval mode for every run, the Harness's own sandbox with its automatic reviewer, over a flag that chooses between refusing and reviewing escalation

#### Because

a refused escalation fails the render check for reasons the skill and the linter cannot fix, and a sandbox axis would double every shell without measuring either of them

#### Unless

a Harness's automatic reviewer approves commands a repair must never run, in which case that Harness falls back to refusing escalation

## Consequences

### Pros

- Every cell of the eval matrix runs under the same approval, so its result measures the skill and the linter.
- The runner, its options and its report lose an axis.

### Cons

- A run can no longer show how a skill copes when every escalation is refused.
- The run trusts each Harness's automatic reviewer for commands outside the sandbox.
