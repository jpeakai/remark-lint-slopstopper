# Checkout authorization sequence

Family detector: `sequence`.

```mermaid
---
config: {"themeVariables":{"dropShadow":"none","nodeShadow":false,"useGradient":false},"look":"neo","layout":"elk","fontFamily":"\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"}
---
sequenceDiagram
  box rgba(195, 175, 253, 0.16) Customer side
    actor Buyer
  end
  box rgba(233, 178, 106, 0.16) Order services
    participant Checkout@{ "type": "control" }
    participant Stock@{ "type": "database" }
  end
  box rgba(88, 209, 229, 0.16) Payment services
    participant Payment@{ "type": "boundary" }
  end
  Buyer->>Checkout: Confirm basket
  Checkout->>Stock: Reserve items
  Stock-->>Checkout: Reservation token
  Checkout->>Payment: Authorize total
  alt Authorization accepted
    Payment-->>Checkout: Authorization reference
    Checkout-->>Buyer: Order confirmation
  else Authorization declined
    Payment-->>Checkout: Decline reason
    Checkout->>Stock: Release reservation
    Checkout-->>Buyer: Payment retry
  end
```
