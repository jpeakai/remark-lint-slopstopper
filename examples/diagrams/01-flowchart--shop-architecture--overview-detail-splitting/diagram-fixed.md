# Shop architecture

Expected VCS: 62.7 from 29 nodes, 32 edges and four author subgraphs.
The single diagram is split into an overview and one detail view per subgraph.
Each subgraph keeps its colour in every view, and dashed nodes are boundary stubs that point outside the detail.

## Overview of the shop

The overview folds each subgraph into one node and keeps every relationship that crosses a subgraph boundary.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  CUST[Customer]
  ADMIN[Administrator]
  CDN[Content cache]
  WAF[Web firewall]
  WEB[["Web: 3 nodes"]]
  ORD[["Orders: 3 nodes"]]
  BIL[["Billing: 3 nodes"]]
  SHP[["Shipping: 3 nodes"]]
  SS[Stock service]
  WH[Warehouse feed]
  RES[Reservation service]
  DB[(Orders DB)]
  PDB[(Payments DB)]
  SDB[(Stock DB)]
  CACHE[(Session cache)]
  MAIL[Email]
  SMS[Text message]
  PUSH[Push alert]
  PSP[Card processor]
  CAR[Carrier]
  LOG[Audit log]
  CUST --> CDN
  CDN --> WAF
  WAF --> WEB
  ADMIN --> WEB
  WEB --> CACHE
  WEB --> ORD
  WEB --> BIL
  ORD --> BIL
  ORD --> RES
  ORD --> DB
  ORD --> SHP
  ORD --> LOG
  BIL --> PDB
  BIL --> PSP
  BIL --> MAIL
  BIL --> LOG
  RES --> SS
  SS --> SDB
  WH --> SS
  SHP --> CAR
  CAR --> SHP
  SHP --> SMS
  SHP --> PUSH
  classDef web fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef orders fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef billing fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef shipping fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  class WEB web
  class ORD orders
  class BIL billing
  class SHP shipping
```

## Web detail

The Web subgraph holds the storefront, the admin console and the API gateway.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  WAF([Web firewall])
  ADMIN([Administrator])
  subgraph web [Web]
    UI[Storefront]
    ADM[Admin console]
    API[API gateway]
  end
  CACHE([Session cache])
  OS([Order service])
  REF([Refund service])
  WAF --> UI
  ADMIN --> ADM
  UI --> API
  ADM --> API
  API --> CACHE
  API --> OS
  ADM --> REF
  classDef web fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef orders fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef billing fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef stub stroke-dasharray:4
  class web web
  class OS orders
  class REF billing
  class WAF,ADMIN,CACHE,OS,REF stub
```

## Orders detail

The Orders subgraph holds the order service, the order queue and the order worker.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  API([API gateway])
  subgraph orders [Orders]
    OS[Order service]
    OQ[Order queue]
    OW[Order worker]
  end
  DB([Orders DB])
  LOG([Audit log])
  PS([Payment service])
  RES([Reservation service])
  SHS([Shipping service])
  API --> OS
  OS --> OQ
  OQ --> OW
  OW --> PS
  OW --> RES
  OS --> DB
  OW --> SHS
  OS --> LOG
  classDef web fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef orders fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef billing fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef shipping fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  classDef stub stroke-dasharray:4
  class API web
  class orders orders
  class PS billing
  class SHS shipping
  class API,DB,LOG,PS,RES,SHS stub
```

## Billing detail

The Billing subgraph holds the payment service, the invoice service and the refund service.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  OW([Order worker])
  ADM([Admin console])
  subgraph billing [Billing]
    PS[Payment service]
    INV[Invoice service]
    REF[Refund service]
  end
  PDB([Payments DB])
  PSP([Card processor])
  MAIL([Email])
  LOG([Audit log])
  OW --> PS
  PS --> PDB
  PS --> PSP
  PS --> INV
  REF --> PS
  ADM --> REF
  INV --> MAIL
  PS --> LOG
  REF --> LOG
  classDef web fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef orders fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef billing fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef stub stroke-dasharray:4
  class ADM web
  class OW orders
  class billing billing
  class OW,ADM,PDB,PSP,MAIL,LOG stub
```

## Shipping detail

The Shipping subgraph holds the shipping service, the label printer and the tracking feed.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart LR
  OW([Order worker])
  subgraph shipping [Shipping]
    SHS[Shipping service]
    LBL[Label printer]
    TRK[Tracking feed]
  end
  CAR([Carrier])
  SMS([Text message])
  PUSH([Push alert])
  OW --> SHS
  SHS --> LBL
  SHS --> CAR
  CAR --> TRK
  TRK --> SHS
  SHS --> SMS
  SHS --> PUSH
  classDef orders fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef shipping fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  classDef stub stroke-dasharray:4
  class OW orders
  class shipping shipping
  class OW,CAR,SMS,PUSH stub
```
