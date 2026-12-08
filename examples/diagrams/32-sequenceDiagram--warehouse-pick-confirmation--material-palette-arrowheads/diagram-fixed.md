# Warehouse pick confirmation

Family detector: `sequence`.
Measured with the `mkdocs-material` viewer profile, using this site's palettes.

```mermaid
---
config:
  themeVariables:
    dropShadow: "none"
    nodeShadow: false
    useGradient: false
    actorBorder: "#7c7a7b"
    actorLineColor: "#7c7a7b"
    signalColor: "#7c7a7b"
    noteBkgColor: "#e9b26a24"
    noteBorderColor: "#946c2d"
    sequenceNumberColor: "#000000"
    labelBoxBkgColor: "#58d1e526"
    labelBoxBorderColor: "#148396"
    activationBkgColor: "#f2a0cb"
    activationBorderColor: "#9e5c7c"
  look: "neo"
  layout: "elk"
  fontFamily: "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
---
sequenceDiagram
  box rgba(195, 175, 253, 0.15) Warehouse floor
    actor Picker
    participant Scanner@{ "type": "boundary" }
  end
  box rgba(233, 178, 106, 0.14) Inventory
    participant Stock@{ "type": "control" } as Stock service
  end
  Picker->>Scanner: Scan shelf label
  Scanner->>Stock: Reserve item
  Stock-->>Scanner: Reservation confirmed
  Scanner-->>Picker: Show next shelf
```
