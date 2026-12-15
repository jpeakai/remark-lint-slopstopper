# Warehouse rollout schedule

Family detector: `gantt`.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
    sectionBkgColor: "#c3affd"
    altSectionBkgColor: "#e9b26a"
    taskBkgColor: "#9bbeff"
    taskBorderColor: "#5d73a8"
    taskTextColor: "#1c1a20"
    gridColor: "#898788"
    todayLineColor: "#c4749d"
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
---
gantt
  dateFormat YYYY-MM-DD
  section Preparation
  Inventory audit :audit, 2026-11-02, 3d
  Staff training :train, after audit, 2d
  section Rollout
  Pilot warehouse :pilot, after train, 4d
  Carrier validation :carrier, after pilot, 2d
  Regional launch :launch, after carrier, 1d
```
