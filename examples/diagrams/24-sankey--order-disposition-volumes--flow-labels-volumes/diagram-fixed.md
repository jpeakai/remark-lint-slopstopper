# Order disposition volumes

Family detector: `sankey`.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
    textColor: "#1c1a20"
    mainBkg: "#faf8f9"
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  sankey:
    labelStyle: outlined
    nodeColors:
      Placed: "#c3affd"
      Payment accepted: "#c3affd"
      Shipped: "#c3affd"
      Payment declined: "#e9b26a"
      Cancelled: "#e9b26a"
      Returned: "#e9b26a"
      Delivered: "#58d1e5"
  themeCSS: ".link { mix-blend-mode: normal !important; stroke-opacity: 0.16; }"
---
sankey-beta

Placed,Payment accepted,920
Placed,Payment declined,80
Payment accepted,Shipped,870
Payment accepted,Cancelled,50
Shipped,Delivered,830
Shipped,Returned,40
```
