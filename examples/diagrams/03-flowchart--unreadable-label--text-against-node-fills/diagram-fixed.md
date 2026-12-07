# Unreadable label

The label now takes the host theme's text colour on a light violet tint, so it reads in both themes.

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
---
flowchart LR
  A[Unreadable label]
  classDef label fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  class A label
```
