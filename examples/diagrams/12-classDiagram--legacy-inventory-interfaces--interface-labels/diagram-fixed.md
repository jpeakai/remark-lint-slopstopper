# Legacy inventory interfaces

Family detector: `class`.

```mermaid
---
config: {"theme":"base","look":"classic","class":{"defaultRenderer":"dagre-d3"},"themeVariables":{"primaryTextColor":"#1c1a20","classText":"#1c1a20","primaryColor":"#c3affd","mainBkg":"#c3affd","primaryBorderColor":"#7d68a4","lineColor":"#898788","edgeLabelBackground":"#faf8f9"}}
---
classDiagram
  class StockReader {
    <<interface>>
    +available(sku) int
  }
  class WarehouseStock {
    +available(sku) int
    +reserve(sku, quantity)
  }
  class Reservation {
    +string reservationId
    +release()
  }
  StockReader <|.. WarehouseStock
  WarehouseStock --> Reservation : creates
```
