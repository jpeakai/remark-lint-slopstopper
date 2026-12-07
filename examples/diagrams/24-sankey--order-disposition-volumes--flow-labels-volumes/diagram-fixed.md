# Order disposition volumes

Family detector: `sankey`.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false,
      "textColor": "#1c1a20",
      "mainBkg": "#faf8f9"
    },
    "themeCSS": ".link { mix-blend-mode: normal !important; stroke-opacity: 0.16; }",
    "sankey": {
      "labelStyle": "outlined",
      "nodeColors": {
        "Placed": "#c3affd",
        "Payment accepted": "#e9b26a",
        "Payment declined": "#58d1e5",
        "Shipped": "#f2a0cb",
        "Cancelled": "#adca7b",
        "Delivered": "#9bbeff",
        "Returned": "#fba587"
      }
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
---
sankey-beta

Placed,Payment accepted,920
Placed,Payment declined,80
Payment accepted,Shipped,870
Payment accepted,Cancelled,50
Shipped,Delivered,830
Shipped,Returned,40
```
