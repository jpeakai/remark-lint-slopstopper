# Legacy returns routing

Family detector: `flowchart`.

```mermaid
---
config: {"themeVariables":{"dropShadow":"none","nodeShadow":false,"useGradient":false},"look":"neo","layout":"elk","fontFamily":"\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif","htmlLabels":false}
---
graph LR
  Customer[Customer] --> Portal[Returns portal]
  Portal --> Eligibility{Within 30 days?}
  Eligibility -->|Yes| Label[Issue return label]
  Eligibility -->|No| Review[Manual review]
  Label --> Warehouse[Warehouse inspection]
  Review --> Warehouse
  Warehouse --> Refund[Refund original payment]

  classDef customer fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef returnsDesk fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef warehouse fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  class Customer customer
  class Portal,Eligibility,Label,Review returnsDesk
  class Warehouse,Refund warehouse
```
