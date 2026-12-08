# Checkout release work

Family detector: `kanban`.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false,
      "cScale0": "#c3affd",
      "cScale1": "#e9b26a",
      "cScale2": "#58d1e5",
      "cScale3": "#f2a0cb",
      "cScale4": "#adca7b",
      "cScale5": "#9bbeff",
      "cScale6": "#fba587",
      "cScale7": "#63d5bd",
      "cScale8": "#703a86",
      "cScale9": "#675300",
      "cScale10": "#c3affd",
      "cScale11": "#e9b26a",
      "cScaleLabel0": "#1c1a20",
      "cScaleLabel1": "#1c1a20",
      "cScaleLabel2": "#1c1a20",
      "cScaleLabel3": "#1c1a20",
      "cScaleLabel4": "#1c1a20",
      "cScaleLabel5": "#1c1a20",
      "cScaleLabel6": "#1c1a20",
      "cScaleLabel7": "#1c1a20",
      "cScaleLabel8": "#dddddd",
      "cScaleLabel9": "#dddddd",
      "cScaleLabel10": "#1c1a20",
      "cScaleLabel11": "#1c1a20",
      "background": "#faf8f9",
      "nodeBorder": "#7c7a7b",
      "textColor": "#1c1a20"
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
---
kanban
  backlog[Backlog]
    tracing[Trace failed payments]
    export[Export refund evidence]
  progress[In progress]
    retry[Bound authorization retries]
    stock[Reconcile stock reservations]
  review[Review]
    alert[Review payment alerts]
  done[Done]
    receipt[Send order receipts]
```
