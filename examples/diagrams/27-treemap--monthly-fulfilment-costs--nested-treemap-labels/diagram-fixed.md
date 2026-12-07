# Monthly fulfilment costs

Family detector: `treemap`.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
---
treemap-beta
"Fulfilment"
  "Warehouse":::warehouse
    "Picking": 34:::warehouse
    "Packing": 16:::warehouse
  "Transport":::transport
    "Domestic": 30:::transport
    "International": 20:::transport

classDef warehouse fill:#c3affd29,stroke:#c3affd,stroke-width:2px
classDef transport fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
```
