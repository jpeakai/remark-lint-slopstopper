# Reservation lifecycle

Family detector: `state`.

```mermaid
---
config: {"theme":"base","themeVariables":{"primaryTextColor":"#1c1a20","primaryColor":"#c3affd","mainBkg":"#c3affd","primaryBorderColor":"#7d68a4","lineColor":"#898788","labelBackgroundColor":"#faf8f9","transitionLabelColor":"#1c1a20"}}
---
stateDiagram-v2
  [*] --> Pending
  Pending --> Held : inventory reserved
  Pending --> Rejected : no stock
  Held --> Confirmed : payment authorized
  Held --> Released : payment declined
  Held --> Expired : fifteen minutes elapsed
  Confirmed --> [*]
  Rejected --> [*]
  Released --> [*]
  Expired --> [*]
```
