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
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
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
  UpdateElementStyle(buyer, $bgColor="#c3affd29", $borderColor="#c3affd")
  UpdateElementStyle(checkout, $bgColor="#e9b26a29", $borderColor="#e9b26a")
  UpdateElementStyle(bank, $bgColor="#58d1e529", $borderColor="#58d1e5")
  UpdateElementStyle(carrier, $bgColor="#58d1e529", $borderColor="#58d1e5")
```
