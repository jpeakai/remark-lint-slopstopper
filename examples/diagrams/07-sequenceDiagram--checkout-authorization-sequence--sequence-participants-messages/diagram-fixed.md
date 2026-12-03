# Checkout authorization sequence

Family detector: `sequence`.

```mermaid
---
config: {"themeVariables":{"actorTextColor":"#1c1a20","actorBkg":"#c3affd","actorBorder":"#7d68a4","actorLineColor":"#898788","signalColor":"#898788","labelBoxBkgColor":"#f1ecfa","labelTextColor":"#1c1a20"}}
---
sequenceDiagram
  participant Buyer
  participant Checkout
  participant Stock
  participant Payment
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
