# Returns responsibility lanes

Family detector: `swimlane`.

```mermaid
---
config: {"themeVariables":{"primaryTextColor":"#1c1a20","primaryColor":"#c3affd","mainBkg":"#c3affd","primaryBorderColor":"#7d68a4","lineColor":"#898788"}}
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
  style Customer fill:#f1ecfa,stroke:#7d68a4,color:#1c1a20,stroke-width:2px
  style Support fill:#f7edf0,stroke:#946c2d,color:#1c1a20,stroke-width:2px
  style Warehouse fill:#e0f2f6,stroke:#148396,color:#1c1a20,stroke-width:2px
  classDef customer fill:#c3affd,stroke:#7d68a4,color:#1c1a20
  class Request,Pack customer
  classDef support fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  classDef warehouse fill:#58d1e5,stroke:#148396,color:#1c1a20
  class Approve,Notify support
  class Inspect,Restock warehouse
```
