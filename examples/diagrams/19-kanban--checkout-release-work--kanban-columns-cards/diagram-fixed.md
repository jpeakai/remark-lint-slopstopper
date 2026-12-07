# Checkout release work

Family detector: `kanban`.

```mermaid
---
config: {"theme":"base","themeVariables":{"textColor":"#1c1a20","background":"#faf8f9","cScale2":"#c3affd","cScale3":"#e9b26a","cScale4":"#58d1e5","cScale5":"#f2a0cb"}}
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
