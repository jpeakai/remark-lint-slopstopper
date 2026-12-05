# Checkout infrastructure

Family detector: `architecture`.

```mermaid
---
config: {"themeVariables":{"archEdgeColor":"#898788","archEdgeArrowColor":"#898788","lineColor":"#898788","archGroupBorderColor":"#7d68a4"}}
---
architecture-beta
  group edge(cloud)[Public edge]
  group core(cloud)[Private services]
  service gateway(server)[Gateway] in edge
  service orders(server)[Orders] in core
  service database(database)[Order database] in core
  service queue(disk)[Fulfilment queue] in core
  gateway:R --> L:orders
  orders:B --> T:database
  orders:R --> L:queue
```
