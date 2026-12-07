# Order domain classes

Family detector: `classDiagram`.

```mermaid
---
config: {
  "themeVariables": {
    "dropShadow": "none",
    "nodeShadow": false,
    "useGradient": false
  },
  "look": "neo",
  "layout": "elk",
  "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
}
---
classDiagram
  class Order:::order {
    +string orderId
    +decimal total
    +confirm()
  }
  class OrderLine:::order {
    +string sku
    +int quantity
  }
  class Payment:::payment {
    +string reference
    +authorize()
  }
  class Customer:::customer {
    +string email
  }
  Customer "1" --> "0..*" Order : places
  Order "1" *-- "1..*" OrderLine : contains
  Order "1" --> "1" Payment : charges
  classDef order fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef customer fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef payment fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
```
