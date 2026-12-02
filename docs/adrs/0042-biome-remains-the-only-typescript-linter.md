# SLOP-0042: Biome remains the only TypeScript linter with a 120-character wrapping target

| Field | Value |
|---|---|
| **Status** | Superseded by [SLOP-0043](0043-eslint-only-enforces-blank-line-placement.md), accepted 2026-10-27 |
| **Summary** | Biome enforces braces and formats at 120 columns, while structural blank lines remain a review convention |
| **Tags** | quality, formatting, tooling |
| **Relates to** | Superseded by [SLOP-0043](0043-eslint-only-enforces-blank-line-placement.md) (ESLint now owns blank-line placement only, with Biome retaining formatting and code-quality checks) |
| **Enforced in** | biome.json, which sets a 120-character target, required braces and a 50-line function cap excluding blank lines<br>package.json, whose format command limits unsafe fixes to required braces before running the formatter<br>CODING_STANDARDS.md, whose readability section defines reviewed structural spacing |

## Decision

### The lens

#### Given

compact TypeScript needs breathing space, but maintaining a second linter adds unwanted tooling

#### We prefer

Biome as the single linter and formatter, with required braces, a 120-character target and reviewed blank-line conventions

#### Because

the existing tool handles the native rules and preserves readable spacing without introducing another linter

#### Unless

automated blank-line enforcement becomes more important than the cost of an additional tool or a maintained Biome plugin

## Consequences

### Pros

- Contributors retain one TypeScript linter and formatter.
- Returns, completed control flow, functions and methods have reviewed visual separation.
- Related variables, type definitions, imports and class fields can stay grouped.
- The 50-line function cap counts code without penalising readability gaps.

### Cons

- Biome preserves intentional blank lines but does not enforce the complete placement convention.
- Code review must maintain logical grouping and test phase boundaries.
- The 120-character setting is a wrapping target rather than a hard limit for indivisible source text.
