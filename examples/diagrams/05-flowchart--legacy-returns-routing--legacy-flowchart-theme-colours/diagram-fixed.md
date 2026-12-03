# Legacy returns routing

Family detector: `flowchart`.

```mermaid
---
config:
  theme: base
  themeVariables:
    primaryColor: "#c3affd"
    mainBkg: "#c3affd"
    primaryBorderColor: "#7d68a4"
    primaryTextColor: "#1c1a20"
    textColor: "#1c1a20"
    edgeLabelBackground: "#faf8f9"
    lineColor: "#898788"
  flowchart:
    defaultRenderer: dagre-d3
---
graph LR
  Customer[Customer] --> Portal[Returns portal]
  Portal --> Eligibility{Within 30 days?}
  Eligibility -->|Yes| Label[Issue return label]
  Eligibility -->|No| Review[Manual review]
  Label --> Warehouse[Warehouse inspection]
  Review --> Warehouse
  Warehouse --> Refund[Refund original payment]
```
