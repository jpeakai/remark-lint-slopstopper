# Warehouse pick confirmation

Family detector: `sequence`.
Measured with the `mkdocs-material` viewer profile, using this site's palettes.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
    signalColor: "#1c8778"
    actorLineColor: "#1c8778"
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
---
sequenceDiagram
  box rgba(195, 175, 253, 0.16) Warehouse floor
    actor Picker
    participant Scanner@{ "type": "boundary" }
  end
  box rgba(233, 178, 106, 0.16) Stock systems
    participant Stock@{ "type": "database" } as Stock service
  end
  Picker->>Scanner: Scan shelf label
  Scanner->>Stock: Reserve item
  Stock-->>Scanner: Reservation confirmed
  Scanner-->>Picker: Show next shelf
```
