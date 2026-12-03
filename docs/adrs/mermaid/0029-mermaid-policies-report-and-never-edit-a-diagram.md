# SLOP-0029: Mermaid policies report findings with guidance and never edit a diagram

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25 |
| **Summary** | Contrast and complexity expose no fix, and a split plan is a recommendation a human applies |
| **Tags** | mermaid, fixing, safety |
| **Relates to** | Extended by [SLOP-0030](0030-a-split-plan-is-verified-independently-and-by-reparse.md) (the plan a finding carries is checked before it is offered, and still never applied)<br>Extended by [SLOP-0032](0032-a-refused-plan-offers-the-list-or-matrix-that-reads-better.md) (where no plan fits, the finding carries a list or matrix instead)<br>See also [SLOP-0041](../dev/0041-rule-definitions-live-in-src-rules-with-one-registry.md) (a Mermaid Rule Definition declares no fixes, because Mermaid policies never edit a diagram) |
| **Enforced in** | src/rules.ts, whose FIXABLE_RULE is the sentence layout policy alone<br>src/remark/plugin.ts, which selects edits only from visible FIXABLE_RULE findings<br>src/mermaid/complexity/policy.ts, which formats a split plan into the diagnostic message and returns no edit<br>src/mermaid/contrast/policy.ts, which reports ratios and unauditable surfaces without a replacement colour<br>CONTRIBUTING.md, which forbids rewriting Mermaid fences through a generic Markdown serializer |

## Decision

### The lens

#### Given

a diagram fails contrast or exceeds its acceptable visual complexity score, and many repairs would clear the finding

#### We prefer

reporting the finding with concrete guidance, over rewriting the fence, even under fix true.
Guidance includes the measured ratio or a verified overview and detail sources

#### Because

a replacement colour is a palette choice and a split boundary is a design decision.
Both change what the diagram says, so only the author can make them

#### Unless

never

## Consequences

### Pros

- Running with fix true can never change what a diagram means.
- A complexity finding still names where to cut, not only how small to cut.

### Cons

- Every Mermaid finding needs a human to resolve it, even when black or white text would clearly pass.
- A split plan inside a diagnostic message makes that message long.
