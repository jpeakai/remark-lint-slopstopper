# Shop architecture

Expected VCS: 62.7 from 29 nodes, 32 edges and four author subgraphs.

The repair splits the shop into one overview and one detail per author subgraph.
Each colour marks one category in every view:

- the four author groups: Web, Orders, Billing and Shipping
- entry points: Customer, Administrator, Content cache and Web firewall
- stock: Stock service, Warehouse feed and Reservation service
- data stores: the three databases, Session cache and Audit log
- outbound services: the three customer notices plus the Card processor and Carrier

Dashed nodes in a detail are boundary stubs for nodes that live outside that group.

## Overview of the shop

The overview folds each author subgraph into one node and keeps every relationship that crosses a group boundary.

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
---
flowchart TD
  CUST[Customer]
  ADMIN[Administrator]
  CDN[Content cache]
  WAF[Web firewall]
  gWeb[[Web]]
  gOrders[[Orders]]
  gBilling[[Billing]]
  gShipping[[Shipping]]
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
  WAF --> gWeb
  ADMIN --> gWeb
  gWeb --> CACHE
  gWeb --> gOrders
  gOrders --> gBilling
  gOrders --> RES
  gOrders --> DB
  gBilling --> PDB
  gBilling --> PSP
  gWeb --> gBilling
  gBilling --> MAIL
  RES --> SS
  SS --> SDB
  WH --> SS
  gOrders --> gShipping
  gShipping --> CAR
  CAR --> gShipping
  gShipping --> SMS
  gShipping --> PUSH
  gOrders --> LOG
  gBilling --> LOG
  classDef web fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef orders fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef billing fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef shipping fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  classDef entry fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  classDef stock fill:#ffb98f29,stroke:#ffb98f,stroke-width:2px
  classDef stores fill:#00e9e029,stroke:#00e9e0,stroke-width:2px
  classDef outbound fill:#ffa7fe29,stroke:#ffa7fe,stroke-width:2px
  class gWeb web
  class gOrders orders
  class gBilling billing
  class gShipping shipping
  class CUST,ADMIN,CDN,WAF entry
  class SS,WH,RES stock
  class DB,PDB,SDB,CACHE,LOG stores
  class MAIL,SMS,PUSH,PSP,CAR outbound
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
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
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
  classDef entry fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  classDef stores fill:#00e9e029,stroke:#00e9e0,stroke-width:2px
  classDef stub stroke-dasharray:4
  class web web
  class WAF,ADMIN entry
  class CACHE stores
  class OS orders
  class REF billing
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
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
flowchart TD
  API([API gateway])
  subgraph orders [Orders]
    OS[Order service]
    OQ[Order queue]
    OW[Order worker]
  end
  PS([Payment service])
  RES([Reservation service])
  DB([Orders DB])
  SHS([Shipping service])
  LOG([Audit log])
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
  classDef stock fill:#ffb98f29,stroke:#ffb98f,stroke-width:2px
  classDef stores fill:#00e9e029,stroke:#00e9e0,stroke-width:2px
  classDef stub stroke-dasharray:4
  class orders orders
  class API web
  class PS billing
  class RES stock
  class DB,LOG stores
  class SHS shipping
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
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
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
  classDef stores fill:#00e9e029,stroke:#00e9e0,stroke-width:2px
  classDef outbound fill:#ffa7fe29,stroke:#ffa7fe,stroke-width:2px
  classDef stub stroke-dasharray:4
  class billing billing
  class OW orders
  class ADM web
  class PDB,LOG stores
  class PSP,MAIL outbound
  class OW,ADM,PDB,PSP,MAIL,LOG stub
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
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
flowchart TD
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
  classDef outbound fill:#ffa7fe29,stroke:#ffa7fe,stroke-width:2px
  classDef stub stroke-dasharray:4
  class shipping shipping
  class OW orders
  class CAR,SMS,PUSH outbound
  class OW,CAR,SMS,PUSH stub
```
