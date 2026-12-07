# Warehouse pick confirmation

Family detector: `sequence`.
Measured with the `mkdocs-material` viewer profile, using this site's palettes.

```mermaid
---
config:
  look: classic
  themeVariables:
    actorBorder: '#1c8778'
    dropShadow: 'none'
    actorLineColor: '#1c8778'
    signalColor: '#1c8778'
---
sequenceDiagram
  box rgba(195,175,253,0.16) Warehouse floor
    actor Picker
    participant Scanner@{"type":"boundary"}
  end
  box rgba(233,178,106,0.16) Inventory
    participant Stock@{"type":"control"} as Stock service
  end
  Picker->>Scanner: Scan shelf label
  Scanner->>Stock: Reserve item
  Stock-->>Scanner: Reservation confirmed
  Scanner-->>Picker: Show next shelf
```
