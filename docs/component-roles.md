# Component roles

Each component in the diagram-quality loop has one job, and the jobs rank.
When two components disagree, the higher-ranked job decides, and the lower one is the bug to fix.
Read this before asking the Maintainer where a fault lies; the ranking usually answers it.

## How the components relate

Higher-ranked jobs sit further left in the diagram, and each arrow names what one component hands the next.
Each box groups the components one owner holds.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
  flowchart:
    wrappingWidth: 150
---
flowchart LR
  subgraph designprofiles[design-profiles skill]
    taste[1 Taste Preference in seed.css]
    defaults[3 Reasonable Defaults]
    profile[2 Design Profile in theme.css]
  end
  subgraph mermaidskill[mermaidjs-diagrams skill]
    skill[4 Applies the profile]
  end
  subgraph slopstopper[remark-lint-slopstopper]
    subgraph repairloop[Agent repair loop]
      agent[Agent]
      fence[Mermaid fence]
      lint[5 Slopstopper lint]
    end
    subgraph harness[Examples harness]
      postcheck[6 Post-checks, not authoritative]
    end
  end
  taste -- overrides --> defaults
  taste -- states --> profile
  defaults -- fills gaps --> profile
  profile -- roles --> skill
  skill -- guides --> agent
  agent -- writes --> fence
  fence -- scored by --> lint
  lint -- Diagnostics --> agent
  fence -- checked after the loop --> postcheck
  class designprofiles,taste,defaults,profile profile
  class mermaidskill,skill skill
  class repairloop,agent,fence,lint loop
  class harness,postcheck harness
  class slopstopper slopstopper
  classDef profile fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef skill fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef loop fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef harness fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  classDef slopstopper fill:#fba58729,stroke:#fba587,stroke-width:2px
```

## The ranking

1. **A Taste Preference always wins.**
   Whatever a design profile's `seed.css` states is someone's chosen taste, and nothing below it overrides that choice.
2. **The Design Profile defines every visual role.**
   The design-profiles skill lays out how text, backgrounds, borders and fills are drawn, for both light and dark mode.
   Its `theme.css` is the final definition of a profile's taste.
3. **Reasonable Defaults fill every unstated value.**
   design-profiles generates a value for every role a `seed.css` leaves unstated, and never gets in the way of a Taste Preference.
   An unstated value that fails a check is a fault in our Reasonable Defaults, never a reason to bend the check.
4. **The mermaidjs-diagrams skill applies the Design Profile.**
   It generates diagrams and repairs bad ones, applying the Design Profile to every diagram type.
5. **This package's lint steers the loop.**
   Its deterministic Diagnostics act as micro-prompts back to the Agent, so the loop converges on a high-quality diagram.
6. **The examples harness's post-checks watch the loop from outside.**
   They catch an Agent that bailed too early, a skill and lint pairing that does not converge, and invalid output.
   They are not authoritative: they evolve too, and can rest on legacy assumptions.
   A post-check that fights a higher-ranked job is wrong.

## Tracing a fault

Walk the ranking from the top when a check fails:

- **The fence states a Taste Preference.**
  The preference stands; fix whatever rejects it.
- **The fence uses a Reasonable Default that fails.**
  Fix the default in design-profiles.
- **The fence lacks the Design Profile's values.**
  Fix mermaidjs-diagrams, which must apply them.
- **The lint scores something the renderer does not paint.**
  Fix the lint's model.
- **A post-check rejects a fence that the lint passes and the Design Profile allows.**
  Fix the post-check.

## Where each component lives

| Component | Location |
|---|---|
| design-profiles skill | jpeakai/skills, `skills/design-profiles/` |
| mermaidjs-diagrams skill | jpeakai/skills, `skills/mermaidjs-diagrams/` |
| This package's lint | `src/` |
| Examples harness and its post-checks | `examples/scripts/`, including `profile-check.ts` and `postchecks.ts` |
