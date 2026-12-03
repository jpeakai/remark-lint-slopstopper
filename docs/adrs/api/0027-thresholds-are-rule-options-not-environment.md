# SLOP-0027: Complexity thresholds are remark rule options, never environment variables

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25 |
| **Summary** | A density preset and numeric overrides come only from the plugin options a remark configuration commits |
| **Tags** | mermaid, complexity, configuration |
| **Relates to** | See also [SLOP-0028](../mermaid/0028-the-score-counts-what-a-reader-must-read.md) (the thresholds are compared against this score) |
| **Enforced in** | src/mermaid/complexity/metrics.ts, whose thresholdsFrom reads only the preset and numeric option fields it is given<br>src/mermaid/complexity/policy.ts, which passes the rule's complexity options or its shared options to thresholdsFrom<br>src/remark/plugin.ts, which merges shared options under each rule's own options<br>the absence of process.env reads anywhere under src/ |

## Decision

### The lens

#### Given

a project needs different density limits for its diagrams

#### We prefer

setting a preset such as low-density or numeric threshold overrides in the remark plugin options, over environment variables

#### Because

the remark configuration is committed and reviewed, so a verdict is a function of the repository and its configuration alone

#### Unless

never

## Consequences

### Pros

- The same commit gives the same verdict on every machine and in CI.
- Overriding any threshold marks the preset as custom in the message, so the reader knows the limits moved.

### Cons

- A one-off stricter run needs another remark configuration file, passed with --rc-path.
