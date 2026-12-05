# SLOP-0054: A Host Default Surface passes within five percent of its contrast target

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-04 |
| **Summary** | Text whose colours only the viewer's Mermaid theme sets passes at 95% of the WCAG target; text the fence can colour keeps the full target |
| **Tags** | mermaid, contrast, accessibility |
| **Relates to** | See also [SLOP-0006](../api/0006-a-finding-fails-or-the-policy-is-off.md) (a surface inside the tolerance is no finding; every finding still fails)<br>See also [SLOP-0024](0024-theme-colours-come-from-mermaids-theme-engine.md) (the theme engine resolves the default colours this record tolerates)<br>See also [SLOP-0055](0055-an-edge-label-is-measured-on-its-box-not-the-edge-line-behind-it.md) (SVG labels pass at the full target once the line is not scored)<br>Extended by [SLOP-0056](0056-a-sequence-note-is-a-host-default-surface-when-the-fence-states-no-theme-colour.md) (a sequence note is a Host Default Surface) |
| **Enforced in** | src/mermaid/contrast/rendered.ts, whose labelSurfaces marks an edge label a Host Default Surface<br>src/mermaid/contrast/policy.ts, whose HOST_DEFAULT_TOLERANCE lowers that surface's target<br>src/mermaid/contrast/host-default.test.ts |

## Decision

### The lens

#### Given

Mermaid 12.4.0's dark theme paints an unstyled edge label `#ccc` on `#585858`, 4.43:1, below the 4.5:1 target.
A Markdown fence serves both light and dark modes, so it pins no theme.
No class, link style or theme variable recolours that label in one mode without breaking the other, and every value tried fails a viewer.

#### We prefer

a 5% tolerance below the WCAG target for a Host Default Surface, over failing every diagram that has an edge label

#### Because

the shortfall is Mermaid's own palette, every best effort within its configuration and APIs has been tried, and a gate that fails Mermaid's unstyled output measures Mermaid rather than the diagram

#### Unless

a Mermaid configuration or API lets a fence correct the colour in both modes, such as a translucent label box that lets the page show through.
Then the diagram must use it, and this tolerance is withdrawn by a superseding record

## Consequences

### Pros

- A diagram with edge labels passes when it states no colour that touches them.
- A label the fence colours, by a link style, a theme or a theme variable, is still held to the full 4.5:1.

### Cons

- A dark-mode edge label 1.5% short of AA ships without a finding.
- Only edge labels are modelled as Host Default Surfaces today; another surface needs its own provenance check before the tolerance reaches it.
