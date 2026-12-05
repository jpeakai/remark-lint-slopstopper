# Order domain classes

Family detector: `classDiagram`.

```mermaid
---
config:
  look: classic
  class:
    defaultRenderer: dagre-wrapper
  themeVariables:
    lineColor: "#7d68a4"
---
classDiagram
  class Order {
    +string orderId
    +decimal total
    +confirm()
  }
  class OrderLine {
    +string sku
    +int quantity
  }
  class Payment {
    +string reference
    +authorize()
  }
  class Customer {
    +string email
  }
  Customer "1" --> "0..*" Order : places
  Order "1" *-- "1..*" OrderLine : contains
  Order "1" --> "1" Payment : charges
  style Order fill:#c3affd,stroke:#7d68a4,color:#1c1a20
  style OrderLine fill:#c3affd,stroke:#7d68a4,color:#1c1a20
  style Payment fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  style Customer fill:#58d1e5,stroke:#148396,color:#1c1a20
```
