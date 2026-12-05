# SLOP-0056: A sequence note is a Host Default Surface when the fence states no theme colour

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-04 |
| **Summary** | A sequence note takes no style of its own, so in a fence with no theme colour it is a Host Default Surface and passes within 5% of its target |
| **Tags** | mermaid, contrast, accessibility |
| **Relates to** | Extends [SLOP-0054](0054-a-host-default-surface-passes-within-five-percent-of-its-target.md) (the tolerance reaches a surface only with its own provenance check) |
| **Enforced in** | src/mermaid/contrast/analysis.ts, whose collectSequence marks note surfaces<br>src/mermaid/contrast/theme.ts, whose statesThemeColour both families share<br>src/mermaid/contrast/host-default.test.ts |

## Decision

### The lens

#### Given

Mermaid 12.4.0's dark theme paints a sequence note `#b8b6b6` on `#474949`, 4.49:1.
Sequence syntax has no per-note style, so only theme variables can recolour a note, and they apply to both modes.
A repair agent removed every note from one example rather than ship the finding.

#### We prefer

marking a sequence note a Host Default Surface whenever the fence states no theme colour, over holding it to the full target

#### Because

its text and box are the host theme's alone, which is the condition SLOP-0054 tolerates, and no fence styling corrects a note for both modes

#### Unless

Mermaid gives notes a per-note style, or its dark theme's note colours reach 4.5:1

## Consequences

### Pros

- Diagrams keep their notes; nothing is deleted to pass the gate.

### Cons

- A dark-mode note 0.2% short of AA ships without a finding.
