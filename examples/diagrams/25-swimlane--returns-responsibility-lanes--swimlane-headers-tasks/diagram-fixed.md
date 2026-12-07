# Returns responsibility lanes

Family detector: `swimlane`.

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
swimlane-beta LR
  subgraph Customer
    Request[Request return] --> Pack[Pack parcel]
  end
  subgraph Support
    Approve[Approve eligibility]
    Notify[Notify refund]
  end
  subgraph Warehouse
    Inspect[Inspect parcel] --> Restock[Restock items]
  end
  Request --> Approve
  Approve --> Pack
  Pack --> Inspect
  Restock --> Notify
  classDef customer fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef support fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef warehouse fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  class Customer customer
  class Support support
  class Warehouse warehouse
```
