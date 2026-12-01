---
type: Architecture Decision
title: Mermaid 12.4 is the supported engine, its per-family appearance is modelled, and nine cases are out of the audit scope
description: Pin Mermaid 12.4.0, drop Mermaid 11, and report nine named cases as out of scope
tags: [mermaid, contrast, accessibility, viewer, dependencies]
status: accepted
accepted_on: 2026-12-02
enforced_in:
  - package.json, which pins mermaid 12.4.0 and @mermaid-js/parser 2.0.1 exactly, and the documentation site, which bundles the same Mermaid for Material and the comparison gallery
  - src/mermaid/compat/api.ts, whose appearanceOf resolves a diagram's theme and look from its front matter, the viewer's initialisation and Mermaid's per-family defaults
  - src/mermaid/contrast/look.ts and each family's surface adapter, which model the neo look's drop shadows, the colour themes' palette slots and the redux timeline paint
  - src/mermaid/contrast/analysis.ts, whose OUT_OF_SCOPE set reports gitGraph, wardley, mindmap, cynefin, block and eventmodeling, and the surface adapters, which report treemap style modifiers, custom themeCSS and inline HTML label styles, each as out of scope
  - examples/scripts/browser/viewer.test.ts, which checks every in-scope family, the new usecase and agentflow families, the neo look, the colour themes and the redux timeline against Chromium's paint on both viewer profiles in both modes
generated: { by: human:maintainer, at: 2026-12-02T00:00:00Z }
---

<!-- GENERATED from SLOP-0048 by okf_render.py. Do not edit; edit the .yml and regenerate. -->

## Relates to

- See also [SLOP-0053](0053-material-label-colour-replaces-authored-html-label-colour.md) (the in-scope families' labels follow Material's label colour precedence there)
- Supersedes [SLOP-0044](0044-theme-selection-is-delegated-to-the-pinned-engine.md) (the engine now also resolves each family's own theme and look, and the renderer branches on theme names are modelled instead of reported)
- Extends [SLOP-0046](0046-viewer-profiles-are-verified-against-browser-paint.md) (the browser test now draws with Mermaid 12.4.0 and records the audit scope the maintainer set for issue #52)
- See also [SLOP-0028](0028-unmodelled-styling-is-an-error-never-a-guess.md) (an out-of-scope case is reported, never guessed or passed)
- Extended by [SLOP-0049](0049-every-sankey-case-is-modelled-point-by-point.md) (every Sankey case left to issue #53 is modelled, and a circular flow is a Render Failure)
- Extended by [SLOP-0052](0052-flowchart-labels-sit-on-the-backdrop-their-shape-paints.md) (each flowchart shape's paint under its label is modelled there)
- Extended by [SLOP-0050](0050-venn-text-is-measured-on-every-region-it-may-reach.md) (Venn style statements and positioned text, issue #54, are modelled)
- Extended by [SLOP-0051](0051-a-handdrawn-scribble-is-measured-as-its-flat-pen-colour.md) (the handDrawn look is audited, each scribble measured as the flat colour of its pen)

## Decision

### The lens

#### Given

Mermaid 12 changed what an unconfigured diagram looks like.
Flowchart, swimlane, agentflow, class, state, ER, requirement, sequence, use case and Venn diagrams default to the redux-color theme and the neo look, which tint containers, entities and participants from a palette and draw node shapes over a drop shadow.
A viewer that names a theme, as GitHub does, still renders those families in the neo look, and Material for MkDocs, which names none, renders them in redux-color.
Mermaid 12 also adds use case and agentflow diagrams.
The maintainer's escape-hatch triage set which cases stay outside the audit

#### We prefer

pinning Mermaid 12.4.0, the first release after 12.3.0, resolving each diagram's theme and look as the engine does and modelling what they paint, verified against Chromium for both viewer profiles, over keeping Mermaid 11.17.2, supporting both majors, or reporting the new defaults as unauditable.
The audit scope is every family the parsers read except these nine cases, which are always reported as out of scope:
gitGraph, whose commit, branch and tag paint is out of scope;
wardley, an experimental map whose paint is out of scope;
mindmap, whose nodes sit over their own edges and which Material restyles;
cynefin, an experimental framework diagram;
block diagrams, whose composite fills and spacing are out of scope;
event modeling, whose entity types and HTML cards are out of scope;
treemap style modifiers beyond fill, colour, stroke and font;
custom themeCSS other than the Sankey ribbon and text outline recipes;
and inline HTML label styles


#### Because

readers see the renderer their viewer ships, and Mermaid 11 is no longer it; an analysis that kept Mermaid 11 colours would pass light-mode tints that Material's dark palette cannot read.
A named scope keeps every remaining case either measured against browser paint or visibly reported, never silently passed

#### Unless

a later Mermaid release changes a family's defaults or paint, in which case the browser test fails until the model follows, or the maintainer moves a case into or out of the scope

## Consequences

### Pros

- The audit measures the colours Mermaid 12 paints, including the colour themes' palette fills and the neo look's shadows.
- Material sites learn that Mermaid 12's colour themes leave light fills under the dark palette's light text.
- Use case and agentflow diagrams are audited from release.
- Every out-of-scope case reports one named reason on both contrast policies.

### Cons

- Mermaid 11 users get colours modelled for Mermaid 12.
- Chromium draws an SVG drop shadow through eight-bit linear-light buffers, so the model mirrors that pipeline to match the browser.
- Material loads Mermaid 11 from its CDN unless a site supplies Mermaid itself, as this documentation site does.
- Block, event modeling and mindmap comparisons leave the example gallery, since an out-of-scope diagram cannot pass strict acceptance.
- The handDrawn look stays unmodelled until issue #55, and Sankey and Venn keep their own issues, #53 and #54.
