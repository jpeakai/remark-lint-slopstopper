# Reservation safety requirements

Family detector: `requirement`.

```mermaid
---
config: {"themeVariables":{"dropShadow":"none","nodeShadow":false,"useGradient":false,"edgeLabelBackground":"#58d1e529"},"look":"neo","layout":"elk","fontFamily":"\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"}
---
requirementDiagram
  requirement reservation_expiry {
    id: R1
    text: Unpaid reservations expire within fifteen minutes
    risk: high
    verifymethod: test
  }
  requirement refund_audit {
    id: R2
    text: Every refund records an audit reference
    risk: medium
    verifymethod: inspection
  }
  element checkout_service {
    type: service
    docref: "checkout-contract"
  }
  element expiry_worker {
    type: worker
    docref: "reservation-contract"
  }
  checkout_service - satisfies -> refund_audit
  expiry_worker - satisfies -> reservation_expiry
  classDef group01 fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef group02 fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  class reservation_expiry,refund_audit group01
  class checkout_service,expiry_worker group02
```
