# Checkout migration milestones

Family detector: `timeline`.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
    textColor: "#727272"
    cScale0: "#c3affd"
    cScaleLabel0: "#1c1a20"
    cScaleInv0: "#7d68a4"
    cScale1: "#e9b26a"
    cScaleLabel1: "#1c1a20"
    cScaleInv1: "#946c2d"
    cScaleLabel11: "#727272"
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
---
timeline
  section Foundation
    2026-01 : Publish payment contract : Add reservation tracing
    2026-02 : Deploy idempotent authorization
  section Expansion
    2026-03 : Pilot regional fulfilment
    2026-04 : Enable refund reconciliation : Retire batch settlement
```
