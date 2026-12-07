# Buyer returns journey

Family detector: `journey`.

```mermaid
---
config: {"themeVariables":{"dropShadow":"none","nodeShadow":false,"useGradient":false},"look":"neo","layout":"elk","fontFamily":"\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"}
---
journey
  section Request
    Find order: 5: Buyer
    Explain issue: 3: Buyer
    Approve return: 4: Support
  section Fulfilment
    Print label: 4: Buyer
    Inspect parcel: 3: Warehouse
    Confirm refund: 5: Support
```
