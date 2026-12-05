# SLOP-0006: A custom policy's finding is a fatal error, or the policy is off

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25 |
| **Summary** | Custom severities accept only error or off, and a Mermaid diagram that cannot be evaluated is an error too |
| **Tags** | policy, severity, mermaid |
| **Relates to** | Depended on by [SLOP-0026](../mermaid/0026-unmodelled-styling-is-an-error-never-a-guess.md) (an unauditable surface is a failing finding, not an advisory note)<br>See also [SLOP-0054](../mermaid/0054-a-host-default-surface-passes-within-five-percent-of-its-target.md) (a Host Default Surface inside its tolerance is no finding) |
| **Enforced in** | src/remark/plugin.ts, whose Severity type admits only boolean, 0, 2, off and error, and which marks every emitted message fatal<br>src/mermaid/analyze.ts, which reports a parse failure as mermaid/parse-diagram-unparseable for the selected policy<br>RULES.md, Entry points and severity |

## Decision

### The lens

#### Given

a check is uncertain enough that failing on it seems harsh, or a diagram cannot be parsed so no policy can evaluate it

#### We prefer

a fatal VFile error for every finding of an enabled custom policy, over a warning level or an advisory that does not fail.
A parse failure is reported as an error attributed to the selected Mermaid policy

#### Because

a run that exits 0 should have nothing to report, and a diagram nobody could evaluate has not passed

#### Unless

the policy is switched off, which also skips its parse checks

## Consequences

### Pros

- The exit code and the reported findings always agree.
- A broken diagram never passes a contrast or complexity gate by being unreadable.

### Cons

- A borderline heuristic must be fixed, removed or switched off rather than softened.
- A parse failure is reported once per enabled Mermaid policy rather than as its own configurable rule.
