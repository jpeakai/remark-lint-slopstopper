# Regional order routing

Family detector: `flowchart-elk`.

```mermaid
---
config:
  theme: base
  look: classic
  htmlLabels: false
  themeVariables:
    primaryColor: '#c3affd'
    mainBkg: '#c3affd'
    primaryTextColor: '#1c1a20'
    primaryBorderColor: '#7d68a4'
    lineColor: '#898788'
---
flowchart-elk LR
  Web[Web checkout] --> Router[Regional router]
  Mobile[Mobile checkout] --> Router
  Router --> Europe[Europe order API]
  Router --> America[America order API]
  Europe --> Ledger[Global order ledger]
  America --> Ledger

  classDef router fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  classDef regionalApi fill:#58d1e5,stroke:#148396,color:#1c1a20
  classDef ledger fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20
  class Router router
  class Europe,America regionalApi
  class Ledger ledger
```
