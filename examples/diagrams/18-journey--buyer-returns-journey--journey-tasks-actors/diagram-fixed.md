# Buyer returns journey

Family detector: `journey`.

```mermaid
---
config:
  journey:
    textPlacement: fo
  themeVariables:
    fillType0: '#c3affd29'
    fillType1: '#e9b26a29'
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
