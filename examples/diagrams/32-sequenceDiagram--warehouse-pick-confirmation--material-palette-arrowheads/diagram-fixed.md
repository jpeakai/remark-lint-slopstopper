# Warehouse pick confirmation

Family detector: `sequence`.
Measured with the `mkdocs-material` viewer profile, using this site's palettes.
The revision names the default theme.
The colour theme would fill each participant box with a light palette colour, which the dark palette's text cannot read.
A white rect keeps the messages readable where the default theme meets GitHub's dark page.

```mermaid
---
config:
  theme: default
  themeVariables:
    signalColor: '#7a7a8c'
---
sequenceDiagram
  participant Picker
  participant Scanner
  participant Stock as Stock service
  rect rgb(255, 255, 255)
    Picker->>Scanner: Scan shelf label
    Scanner->>Stock: Reserve item
    Stock-->>Scanner: Reservation confirmed
    Scanner-->>Picker: Show next shelf
  end
```
