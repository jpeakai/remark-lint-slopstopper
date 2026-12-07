# Shop architecture

Expected VCS: 62.7 from 29 nodes, 32 edges and four author subgraphs.

The diagram is split into one overview and one detail per group.
The four author subgraphs keep their names: Web, Orders, Billing and Shipping.

The overview folds each group to one node and keeps every link between groups.
Each detail keeps every node and link inside its group.
Dashed nodes are stubs: they name a node that belongs to another group.
Data stores and external services have no internal links, so they appear only as stubs.

## Overview of the shop groups

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  edge["Edge"]
  web["Web"]
  orders["Orders"]
  billing["Billing"]
  shipping["Shipping"]
  stock["Stock"]
  ext["External services"]
  data["Data stores"]
  edge --> web
  web --> data
  web --> orders
  orders --> billing
  orders --> stock
  orders --> data
  billing --> data
  billing --> ext
  web --> billing
  orders --> shipping
  shipping --> ext
  ext --> shipping
  classDef group01 fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef group02 fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef group03 fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef group04 fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  classDef group05 fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  classDef group06 fill:#9bbeff29,stroke:#9bbeff,stroke-width:2px
  classDef group07 fill:#fba58729,stroke:#fba587,stroke-width:2px
  classDef group08 fill:#63d5bd29,stroke:#63d5bd,stroke-width:2px
  class edge group01
  class web group02
  class orders group03
  class billing group04
  class shipping group05
  class stock group06
  class ext group07
  class data group08
```

## Edge detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  subgraph edge ["Edge"]
    CUST[Customer]
    ADMIN[Administrator]
    CDN[Content cache]
    WAF[Web firewall]
  end
  UI[Storefront]
  ADM[Admin console]
  CUST --> CDN
  CDN --> WAF
  WAF --> UI
  ADMIN --> ADM
  classDef group01 fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef group02 fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef stub stroke-dasharray:4 3
  class edge group01
  class UI,ADM group02
  class UI,ADM stub
```

## Web detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  subgraph web ["Web"]
    UI[Storefront]
    ADM[Admin console]
    API[API gateway]
  end
  WAF[Web firewall]
  ADMIN[Administrator]
  CACHE[(Session cache)]
  OS[Order service]
  REF[Refund service]
  WAF --> UI
  ADMIN --> ADM
  UI --> API
  ADM --> API
  API --> CACHE
  API --> OS
  ADM --> REF
  classDef group01 fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef group02 fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef group03 fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef group04 fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  classDef group08 fill:#63d5bd29,stroke:#63d5bd,stroke-width:2px
  classDef stub stroke-dasharray:4 3
  class web group02
  class WAF,ADMIN group01
  class OS group03
  class REF group04
  class CACHE group08
  class WAF,ADMIN,CACHE,OS,REF stub
```

## Orders detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  subgraph orders ["Orders"]
    OS[Order service]
    OQ[Order queue]
    OW[Order worker]
  end
  API[API gateway]
  PS[Payment service]
  RES[Reservation service]
  DB[(Orders DB)]
  SHS[Shipping service]
  LOG[Audit log]
  API --> OS
  OS --> OQ
  OQ --> OW
  OW --> PS
  OW --> RES
  OS --> DB
  OW --> SHS
  OS --> LOG
  classDef group02 fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef group03 fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef group04 fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  classDef group05 fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  classDef group06 fill:#9bbeff29,stroke:#9bbeff,stroke-width:2px
  classDef group08 fill:#63d5bd29,stroke:#63d5bd,stroke-width:2px
  classDef stub stroke-dasharray:4 3
  class orders group03
  class API group02
  class PS group04
  class SHS group05
  class RES group06
  class DB,LOG group08
  class API,PS,RES,DB,SHS,LOG stub
```

## Billing detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  subgraph billing ["Billing"]
    PS[Payment service]
    INV[Invoice service]
    REF[Refund service]
  end
  OW[Order worker]
  PDB[(Payments DB)]
  PSP[Card processor]
  ADM[Admin console]
  MAIL[Email]
  LOG[Audit log]
  OW --> PS
  PS --> PDB
  PS --> PSP
  PS --> INV
  REF --> PS
  ADM --> REF
  INV --> MAIL
  PS --> LOG
  REF --> LOG
  classDef group02 fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef group03 fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef group04 fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  classDef group07 fill:#fba58729,stroke:#fba587,stroke-width:2px
  classDef group08 fill:#63d5bd29,stroke:#63d5bd,stroke-width:2px
  classDef stub stroke-dasharray:4 3
  class billing group04
  class ADM group02
  class OW group03
  class PSP,MAIL group07
  class PDB,LOG group08
  class OW,PDB,PSP,ADM,MAIL,LOG stub
```

## Shipping detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  subgraph shipping ["Shipping"]
    SHS[Shipping service]
    LBL[Label printer]
    TRK[Tracking feed]
  end
  OW[Order worker]
  CAR[Carrier]
  SMS[Text message]
  PUSH[Push alert]
  OW --> SHS
  SHS --> LBL
  SHS --> CAR
  CAR --> TRK
  TRK --> SHS
  SHS --> SMS
  SHS --> PUSH
  classDef group03 fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef group05 fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  classDef group07 fill:#fba58729,stroke:#fba587,stroke-width:2px
  classDef stub stroke-dasharray:4 3
  class shipping group05
  class OW group03
  class CAR,SMS,PUSH group07
  class OW,CAR,SMS,PUSH stub
```

## Stock detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  subgraph stock ["Stock"]
    SS[Stock service]
    WH[Warehouse feed]
    RES[Reservation service]
    SDB[(Stock DB)]
  end
  OW[Order worker]
  OW --> RES
  RES --> SS
  SS --> SDB
  WH --> SS
  classDef group03 fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef group06 fill:#9bbeff29,stroke:#9bbeff,stroke-width:2px
  classDef stub stroke-dasharray:4 3
  class stock group06
  class OW group03
  class OW stub
```
