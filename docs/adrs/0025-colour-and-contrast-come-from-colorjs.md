# SLOP-0025: Colour parsing, compositing and WCAG contrast come only from colorjs.io

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25 |
| **Summary** | No hand-written colour parser, luminance formula, alpha blend or contrast ratio |
| **Tags** | mermaid, contrast, dependencies |
| **Relates to** | See also [SLOP-0026](0026-theme-colours-come-from-mermaids-theme-engine.md) (Mermaid resolves the colours, and colorjs.io scores them) |
| **Enforced in** | src/mermaid/contrast/colors.ts, whose wcagRatio, alphaOf, withOpacity and compositeOver call colorjs.io<br>review of every change, which refuses colour maths written outside colors.ts |

## Decision

### The lens

#### Given

the contrast policy must read a colour, composite a translucent fill over its backdrop and score text against 4.5 to 1

#### We prefer

calling colorjs.io for parsing, gamut clipping, compositing and the WCAG 2.1 ratio, over writing our own colour parser, luminance formula or ratio

#### Because

colorjs.io reads every CSS Color Level 4 syntax and implements the published WCAG 2.1 algorithm.
A copy of that maths can only drift from it

#### Unless

never

## Consequences

### Pros

- A reported ratio matches the WCAG 2.1 definition for every colour syntax a browser reads.
- All colour maths lives in one small module.

### Cons

- Any change to a contrast algorithm waits on colorjs.io's release cadence.
- The contrast policy carries a dependency the prose policies never load.
