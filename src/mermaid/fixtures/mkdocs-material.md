# Material for MkDocs viewer

These diagrams are measured with the default indigo palette in its light and slate modes.
Each section names whether it passes or fails there.

## Passing: a flowchart with a cluster in the default theme

```mermaid
---
config:
  theme: default
---
flowchart LR
  subgraph Checkout
    Cart --> Payment
  end
  Payment -->|records| Ledger
```

## Failing: a colour-theme cluster on the dark palette

```mermaid
flowchart LR
  subgraph Checkout
    Cart --> Payment
  end
  Payment -->|records| Ledger
```

## Passing: classic sequence messages and notes in the default theme

```mermaid
---
config:
  theme: default
  look: classic
---
sequenceDiagram
  participant Cart
  participant Payment
  Cart->Payment: authorise card
  Note over Payment: holds funds
```

## Failing: colour-theme participant boxes on the dark palette

```mermaid
sequenceDiagram
  participant Cart
  participant Payment
  Cart->Payment: authorise card
```

## Failing: sequence arrowheads keep the theme on the dark palette

```mermaid
---
config:
  theme: default
  look: classic
---
sequenceDiagram
  participant Cart
  participant Payment
  Cart->>Payment: authorise card
```

## Failing: sequence frame labels in the accent colour

```mermaid
---
config:
  theme: default
  look: classic
---
sequenceDiagram
  participant Cart
  participant Payment
  loop Every retry
    Cart->>Payment: authorise card
  end
```

## Failing: a light radar on the dark palette

```mermaid
radar-beta
  title Capability
  axis speed["Speed"], cost["Cost"], reach["Reach"]
  curve now["Now"]{3,4,3}
```
