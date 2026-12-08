# Warehouse rollout schedule

Family detector: `gantt`.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false,
      "taskBkgColor": "#c3affd",
      "taskBorderColor": "#7d68a4",
      "taskTextColor": "#1c1a20",
      "activeTaskBkgColor": "#e9b26a",
      "activeTaskBorderColor": "#946c2d",
      "doneTaskBkgColor": "#58d1e5",
      "doneTaskBorderColor": "#148396",
      "critBkgColor": "#f2a0cb",
      "critBorderColor": "#9e5c7c",
      "taskTextDarkColor": "#1c1a20",
      "sectionBkgColor": "#c3affd",
      "altSectionBkgColor": "#e9b26a",
      "sectionBkgColor2": "#58d1e5",
      "gridColor": "#7c7a7b"
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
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
