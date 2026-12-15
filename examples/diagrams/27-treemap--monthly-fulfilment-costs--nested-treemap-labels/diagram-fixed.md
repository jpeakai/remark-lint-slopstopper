# Monthly fulfilment costs

Family detector: `treemap`.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
    cScale0: "#faf8f9"
    cScale1: "#e9b26a"
    cScale2: "#58d1e5"
    cScaleLabel0: "#1c1a20"
    cScaleLabel1: "#1c1a20"
    cScaleLabel2: "#1c1a20"
    cScaleLabel3: "#1c1a20"
    cScaleLabel4: "#1c1a20"
    cScaleLabel5: "#1c1a20"
    cScaleLabel6: "#1c1a20"
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
---
treemap-beta
"Fulfilment"
  "Warehouse":::warehouse
    "Picking": 34:::warehouse
    "Packing": 16:::warehouse
  "Transport":::transport
    "Domestic": 30:::transport
    "International": 20:::transport
classDef warehouse stroke:#e9b26a,stroke-width:2px
classDef transport stroke:#58d1e5,stroke-width:2px
```
