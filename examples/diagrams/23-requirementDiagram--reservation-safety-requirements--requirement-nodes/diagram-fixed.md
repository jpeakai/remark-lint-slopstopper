# Reservation safety requirements

Family detector: `requirement`.

```mermaid
---
config:
  theme: base
  look: classic
  htmlLabels: false
  themeVariables:
    requirementTextColor: '#1c1a20'
    nodeTextColor: '#1c1a20'
    requirementBackground: '#c3affd'
    requirementBorderColor: '#7d68a4'
    relationColor: '#898788'
    edgeLabelBackground: '#faf8f9'
    relationLabelColor: '#1c1a20'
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
  style reservation_expiry fill:#c3affd,stroke:#7d68a4,color:#1c1a20
  style refund_audit fill:#c3affd,stroke:#7d68a4,color:#1c1a20
  style checkout_service fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  style expiry_worker fill:#e9b26a,stroke:#946c2d,color:#1c1a20
```
