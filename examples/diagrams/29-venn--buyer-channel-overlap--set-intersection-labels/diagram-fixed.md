# Buyer channel overlap

Family detector: `venn`.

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
---
venn-beta
set Mobile: 70
set Web: 65
set Store: 40
union Mobile,Web: 25
union Mobile,Store: 12
union Web,Store: 10
union Mobile,Web,Store: 5
style Mobile fill:#c3affd,stroke:#c3affd,stroke-width:2
style Web fill:#9bbeff,stroke:#9bbeff,stroke-width:2
style Store fill:#58d1e5,stroke:#58d1e5,stroke-width:2
```
