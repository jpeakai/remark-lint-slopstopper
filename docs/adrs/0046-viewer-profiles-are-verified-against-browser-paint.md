# SLOP-0046: Viewer Profiles are verified against a browser's computed paint, and mkdocs-material models Material's restyling of every family in scope

| Field | Value |
|---|---|
| **Status** | Accepted, 2026-12-01, last changed 2026-12-02 |
| **Summary** | Profile colours must equal a browser's paint of the host; Material is modelled for every family in scope |
| **Tags** | mermaid, contrast, accessibility, viewer |
| **Relates to** | Extended by [SLOP-0053](0053-material-label-colour-replaces-authored-html-label-colour.md) (the precedence between Material's label colour and an authored text colour is modelled there)<br>See also [SLOP-0052](0052-flowchart-labels-sit-on-the-backdrop-their-shape-paints.md) (the flowchart shape backdrops are verified against browser paint in fixtures of their own)<br>Extended by [SLOP-0048](0048-mermaid-twelve-four-is-the-supported-engine-and-audit-scope.md) (the browser test draws with Mermaid 12.4.0, and the audit scope is recorded there)<br>See also [SLOP-0026](0026-theme-colours-come-from-mermaids-theme-engine.md) (the pinned engine resolves theme colours; this record checks the host's restyling of them)<br>See also [SLOP-0028](0028-unmodelled-styling-is-an-error-never-a-guess.md) (styling the model cannot resolve is reported, not guessed; Material's restyling is resolved for every family in scope)<br>See also [SLOP-0049](0049-every-sankey-case-is-modelled-point-by-point.md) (the Sankey paint is verified against Chromium on both viewer profiles, pixel by pixel rather than as a set of colours)<br>See also [SLOP-0051](0051-a-handdrawn-scribble-is-measured-as-its-flat-pen-colour.md) (the pen model is verified against Chromium's paint for both viewer profiles)<br>See also [SLOP-0055](0055-swimlane-edge-labels-are-label-nodes-in-a-lane.md) (the swimlane edge labels are verified against browser paint like every other surface)<br>See also [SLOP-0058](0058-swimlane-labels-are-measured-on-the-lanes-mermaid-stacks-between-their-ends.md) (the swimlane paths are verified against browser paint like every other surface) |
| **Enforced in** | examples/scripts/browser/viewer.test.ts, which draws a diagram of every family the analysis supports on a page of the built documentation site under Material's own bundle, palettes and themeCSS, reads the host anchors from that page's computed custom properties, and requires the modelled label and connector colours to equal the painted ones; it repeats this with every anchor set to a distinct colour, requires the families whose paint Material leaves untouched to paint exactly as on a plain page, requires a diagram's own themeCSS to replace Material's, requires each out-of-scope diagram to be reported as unauditable, and checks every family on a github page in both modes against the viewer stylesheet rules in examples/scripts/browser/fixtures/github-viewer.css; translucent fills sit behind text in fixtures of their own, and colours are read where the text inks the page, from the glyph as painted and the backdrop beneath, with each connector that runs under a label drawn wide enough to read<br>the surface and connector adapters under src/mermaid/contrast/, which take the host anchors and model the Material rules that reach each family, including the positional text:not([class]):last-child rule from each renderer's drawing order<br>src/mermaid/contrast/analysis.ts, which hands the host anchors to every family and withholds them when a diagram sets its own themeCSS, and reports wardley, cynefin and a mindmap on Material as out of scope<br>examples/viewer-profiles.yml, which names the comparisons measured with another profile, read by examples/scripts/viewers.ts for strict validation, acceptance and the site |

## Decision

### The lens

#### Given

both profiles were hand-written models of their hosts.
Rendering a real Material page showed its themeCSS reaching most families beyond the five it was assumed to restyle, through generic rules for unclassed text, bare lines, markers, node shapes and labels, and showed several modelled colours differing from the paint.
GitHub's viewer serves one stylesheet whose rules can be read

#### We prefer

browser tests that compare each profile's model with the computed paint of its real host, drawn with the analysis engine's pinned Mermaid, and a model of Material's restyling in every in-scope family's adapter, verified family by family, over hand-copied colours, an unchecked family list or reporting an in-scope family unauditable because Material restyles it.
The maintainer put wardley, cynefin and mindmap out of scope (issue

#### Because

the paint a reader sees is the only ground truth for contrast, and a family measured in colours Material does not paint, or left unaudited, gives a Material site no answer about the diagrams its readers see

#### Unless

Material's themeCSS or the pinned Mermaid changes how a family paints, in which case the browser test fails until the model follows

## Consequences

### Pros

- A drift between a profile and its host fails a test instead of a reader.
- Every in-scope family the analysis supports is audited on Material, in Material's colours.
- The recorded anchors of a mkdocs-material comparison are checked against the site's computed palette.
- The distinct-anchor run catches a model that reads one anchor where Material reads another.

### Cons

- Rules that depend on drawing order, such as the last unclassed text of a group, tie the model to each renderer's element order.
- Every anchor must be measured, including accentText and the new line and pageText, even on a site whose diagrams never use them.
- The verification draws with Mermaid 11.17.2, while Material loads the newest Mermaid 11 from a CDN at runtime.
- The GitHub stylesheet rules are a copied fixture, re-read by hand when GitHub changes its viewer.
- Wardley maps, Cynefin diagrams and mindmaps on Material are never audited, though they stay visible as unauditable findings.
