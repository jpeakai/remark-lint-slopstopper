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
  look: neo
  layout: elk
  fontFamily: "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
---
sequenceDiagram
  participant Picker
  participant Scanner
  participant Stock as Stock service
  Picker->>Scanner: Scan shelf label
  Scanner->>Stock: Reserve item
  Stock-->>Scanner: Reservation confirmed
  Scanner-->>Picker: Show next shelf
```
