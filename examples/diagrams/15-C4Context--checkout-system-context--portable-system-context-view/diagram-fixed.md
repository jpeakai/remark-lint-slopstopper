# Checkout system context

Family detector: `c4`.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif",
    "c4": {
      "person_bg_color": "#c3affd",
      "person_border_color": "#7d68a4",
      "system_bg_color": "#e9b26a",
      "system_border_color": "#946c2d",
      "external_system_bg_color": "#58d1e5",
      "external_system_border_color": "#148396"
    },
    "themeCSS": "text { paint-order: stroke; stroke: #ffffff; stroke-width: 3px; stroke-linejoin: round; }"
  }
---
C4Context
  Person(buyer, "Buyer", "Places and tracks orders")
  System(checkout, "Checkout", "Creates confirmed orders")
  System_Ext(bank, "Card processor", "Authorizes payments")
  System_Ext(carrier, "Carrier", "Ships confirmed orders")
  Rel(buyer, checkout, "Places orders")
  Rel(checkout, bank, "Authorizes total")
  Rel(checkout, carrier, "Books shipment")
  UpdateElementStyle(buyer, $fontColor="#1c1a20")
  UpdateElementStyle(checkout, $fontColor="#1c1a20")
  UpdateElementStyle(bank, $fontColor="#1c1a20")
  UpdateElementStyle(carrier, $fontColor="#1c1a20")
  UpdateRelStyle(buyer, checkout, $textColor="#1c1a20", $lineColor="#7c7a7b")
  UpdateRelStyle(checkout, bank, $textColor="#1c1a20", $lineColor="#7c7a7b")
  UpdateRelStyle(checkout, carrier, $textColor="#1c1a20", $lineColor="#7c7a7b")
```
