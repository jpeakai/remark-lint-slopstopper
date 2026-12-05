# Buyer channel overlap

Family detector: `venn`.

```mermaid
---
config: {"themeVariables":{"vennSetTextColor":"#1c1a20","venn1":"#c3affd","venn2":"#e9b26a","venn3":"#58d1e5"}}
---
venn-beta
set Mobile: 70
set Web: 65
set Store: 40
union Mobile,Web: 25
union Mobile,Store: 12
union Web,Store: 10
union Mobile,Web,Store: 5
  style Mobile fill:#c3affd,stroke:#7d68a4,fill-opacity:0.82,color:#1c1a20,stroke-width:2
  style Web fill:#e9b26a,stroke:#946c2d,fill-opacity:0.82,color:#1c1a20,stroke-width:2
  style Store fill:#58d1e5,stroke:#148396,fill-opacity:0.82,color:#1c1a20,stroke-width:2
```
