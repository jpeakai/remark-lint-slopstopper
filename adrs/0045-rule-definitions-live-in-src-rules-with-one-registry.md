---
type: Architecture Decision
title: Each policy is one Rule Definition under src/rules, listed in one registry
description: Each policy exports a typed Rule Definition from src/rules, and every identifier list derives from one registry
tags: [architecture, layout]
status: accepted
accepted_on: 2026-11-30
enforced_in:
  - src/rules/types.ts, whose ProseRule and MermaidRule interfaces declare identifier, description, options, scope or input, fixes and check
  - src/rules/prose/ and src/rules/mermaid/, where each file is named by a policy's short name and exports its Rule Definition
  - src/rules/index.ts, the Rule Registry, which derives PROSE_RULES, MERMAID_RULES, RULES and FIX_ORDER and fails to typecheck on a missing definition or a fix order that disagrees with the fixing policies
  - src/prose/analyze.ts and src/mermaid/analyze.ts, which iterate the registry and apply each definition's scope
  - src/rules/README.md and CONTRIBUTING.md, which describe the interface and how to add a policy
generated: { by: human:maintainer, at: 2026-11-30T00:00:00Z }
---

<!-- GENERATED from SLOP-0045 by okf_render.py. Do not edit; edit the .yml and regenerate. -->

## Relates to

- Supersedes [SLOP-0009](0009-one-module-per-rule.md) (the one-module-per-policy preference stands, and the module moves to src/rules and declares its own definition)
- See also [SLOP-0031](0031-mermaid-policies-report-and-never-edit-a-diagram.md) (a Mermaid Rule Definition declares no fixes, because Mermaid policies never edit a diagram)

## Decision

### The lens

#### Given

contributors need one place to find every policy, see what each one reads and trace how the engines call it

#### We prefer

one typed Rule Definition per policy under src/rules and one registry it derives from, over hand tables in each engine

#### Because

a policy's scope, options and fix participation then sit beside its check, and the compiler rejects an identifier without an implementation

#### Unless

a policy needs input neither engine supplies, in which case the interface grows rather than the engine special-casing that policy

## Consequences

### Pros

- Adding a policy touches its identifier, its definition file and one registry entry.
- Whether a policy fixes is declared by the policy itself, and the fix order is checked against it.
- The engines name no individual policy, so a contributor can read one definition without the rest.

### Cons

- The fix order is still a hand-ordered sequence in the registry, because the order is a cross-policy decision.
- The registry loads every definition eagerly, so the Mermaid definitions must keep heavy machinery behind dynamic imports.
- A prose policy still writes its identifier into each Diagnostic as well as its definition.
