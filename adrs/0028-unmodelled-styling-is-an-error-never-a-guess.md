# SLOP-0028: Styling the contrast audit cannot model is reported as an error, never scored by a guess

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-10-25, last changed 2026-12-02 |
| **Summary** | Custom themeCSS, unsupported modes and unmodelled surfaces report unauditable instead of passing silently |
| **Tags** | mermaid, contrast, accessibility |
| **Relates to** | See also [SLOP-0053](0053-material-label-colour-replaces-authored-html-label-colour.md) (agentflow and requirement styles are modelled there instead of reported)<br>See also [SLOP-0048](0048-mermaid-twelve-four-is-the-supported-engine-and-audit-scope.md) (the out-of-scope cases are reported with their own reason, never passed)<br>Depends on [SLOP-0026](0026-theme-colours-come-from-mermaids-theme-engine.md) (what the theme engine cannot resolve is reported, not assumed)<br>See also [SLOP-0027](0027-the-page-canvas-is-a-rule-option-that-defaults-to-github.md) (a canvas that cannot be read is a usage error, as unmodelled styling is a finding)<br>Depends on [SLOP-0007](0007-a-finding-fails-or-the-policy-is-off.md) (an unauditable surface is a failing finding, not an advisory note)<br>See also [SLOP-0044](0044-theme-selection-is-delegated-to-the-pinned-engine.md) (an unknown theme or an unmodelled renderer branch is reported, not guessed)<br>See also [SLOP-0046](0046-viewer-profiles-are-verified-against-browser-paint.md) (styling the model cannot resolve is reported, not guessed; Material's restyling is resolved for every family in scope)<br>See also [SLOP-0049](0049-every-sankey-case-is-modelled-point-by-point.md) (a diagram Mermaid cannot draw is reported as a Render Failure, never scored or passed)<br>See also [SLOP-0051](0051-a-handdrawn-scribble-is-measured-as-its-flat-pen-colour.md) (the look is modelled rather than reported, and the pen is the colour the browser paints, not a guess) |
| **Enforced in** | src/mermaid/contrast/policy.ts, which reports "Contrast cannot be audited" for themeCSS and every skipped surface<br>src/mermaid/contrast/surfaces.ts and src/mermaid/contrast/surfaces/, which return a reason for a surface they cannot resolve<br>src/mermaid/contrast/sequence.test.ts and surfaces.test.ts, which hold unauditable cases to an error |

## Decision

### The lens

#### Given

a diagram uses styling whose rendered text colour or background the audit cannot derive.
Examples are custom themeCSS, an unsupported rendering mode or a surface with no model

#### We prefer

reporting a mermaid/contrast-text-below-aa error that names the selector and the reason, over skipping the surface or scoring an assumed colour

#### Because

a skipped or guessed surface reads as a pass the audit never earned.
The reader who cannot see the text is the one the rule exists for

#### Unless

never

## Consequences

### Pros

- A clean contrast run means every text surface was actually scored in both themes.
- The message tells the author which styling to replace with supported Mermaid colours.

### Cons

- A diagram whose custom CSS is readable still fails until the CSS is replaced or the rule is suppressed.
- Each newly supported diagram family needs a surface model before its styled diagrams can pass.
