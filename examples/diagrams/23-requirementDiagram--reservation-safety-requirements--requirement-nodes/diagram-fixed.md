# Reservation safety requirements

Family detector: `requirement`.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false,
      "mainBkg": "#c3affd",
      "requirementBackground": "#c3affd",
      "requirementBorderColor": "#7d68a4",
      "requirementTextColor": "#1c1a20",
      "nodeBorder": "#7d68a4",
      "nodeTextColor": "#1c1a20",
      "relationColor": "#7c7a7b",
      "lineColor": "#7c7a7b",
      "relationLabelColor": "#1c1a20",
      "textColor": "#1c1a20",
      "edgeLabelBackground": "#faf8f9",
      "requirementEdgeLabelBackground": "#faf8f9"
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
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
```
