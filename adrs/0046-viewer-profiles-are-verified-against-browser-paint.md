---
type: Architecture Decision
title: Viewer Profiles are verified against a browser's computed paint, and mkdocs-material audits only families it models or Material leaves unstyled
description: Profile colours must equal a browser's paint of the host; unverified Material families are unauditable
tags: [mermaid, contrast, accessibility, viewer]
status: accepted
accepted_on: 2026-12-01
enforced_in:
  - examples/scripts/browser/viewer.test.ts, which draws each modelled family on a page of the built documentation site under Material's own bundle, palettes and themeCSS, reads the host anchors from that page's computed custom properties, and requires the modelled label and connector colours to equal the painted ones; it repeats this with every anchor set to a distinct colour, and for github against the viewer stylesheet rules in examples/scripts/browser/fixtures/github-viewer.css
  - src/mermaid/contrast/viewer.ts, whose MATERIAL_FAMILIES lists the modelled families and MATERIAL_UNSTYLED the families Material leaves in Mermaid's default theme
  - src/mermaid/contrast/analysis.ts, whose rejectUnmodelledHost reports any other family as unauditable under mkdocs-material
  - examples/viewer-profiles.yml, which names the comparisons measured with another profile, read by examples/scripts/viewers.ts for strict validation, acceptance and the site
generated: { by: human:maintainer, at: 2026-12-01T00:00:00Z }
---

<!-- GENERATED from SLOP-0046 by okf_render.py. Do not edit; edit the .yml and regenerate. -->

## Relates to

- See also [SLOP-0026](0026-theme-colours-come-from-mermaids-theme-engine.md) (the pinned engine resolves theme colours; this record checks the host's restyling of them)
- See also [SLOP-0028](0028-unmodelled-styling-is-an-error-never-a-guess.md) (an unmodelled host restyle is reported, not guessed)

## Decision

### The lens

#### Given

both profiles were hand-written models of their hosts.
Rendering a real Material page showed its themeCSS reaching most families beyond the five it was assumed to restyle, and showed several modelled colours differing from the paint.
GitHub's viewer serves one stylesheet whose rules can be read

#### We prefer

browser tests that compare each profile's model with the computed paint of its real host, drawn with the analysis engine's pinned Mermaid, and an unauditable error for a Material family the profile neither models nor has verified unstyled, over hand-copied colours and an unchecked family list

#### Because

the paint a reader sees is the only ground truth for contrast, and a family measured in Mermaid's default theme while Material restyles it would pass or fail on colours nobody sees

#### Unless

Material's restyling of another family is modelled and added to the browser test, or Material stops restyling it

## Consequences

### Pros

- A drift between a profile and its host fails a test instead of a reader.
- The recorded anchors of a mkdocs-material comparison are checked against the site's computed palette.
- The distinct-anchor run catches a model that reads one anchor where Material reads another.

### Cons

- Material users cannot audit most families until each restyle is modelled.
- The verification draws with Mermaid 11.17.2, while Material loads the newest Mermaid 11 from a CDN at runtime.
- The GitHub stylesheet rules are a copied fixture, re-read by hand when GitHub changes its viewer.
