# Shop architecture

The original diagram has a VCS of 62.7 from 29 nodes, 32 edges and four subgraphs.

## Overview

The overview groups components by responsibility.
Each detail shows the original connections on its side of the boundary.
Dashed outlines identify components shown in full in another detail.

```mermaid
---
config:
  htmlLabels: false
---
flowchart TD
  access[Access]
  web[Web]
  orders[Orders]
  billing[Billing]
  shipping[Shipping]
  stock[Stock]
  storage[Storage]
  notifications[Notifications]
  PSP[Card processor]
  CAR[Carrier]
  access --> web
  web --> storage
  web --> orders
  orders --> billing
  orders --> stock
  orders --> storage
  billing --> storage
  billing --> PSP
  web --> billing
  billing --> notifications
  orders --> shipping
  shipping --> CAR
  CAR --> shipping
  shipping --> notifications
  classDef accessNode fill:#c3affd,stroke:#7d68a4,color:#1c1a20
  class access accessNode
  classDef webNode fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  class web webNode
  classDef ordersNode fill:#58d1e5,stroke:#148396,color:#1c1a20
  class orders ordersNode
  classDef billingNode fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20
  class billing billingNode
  classDef shippingNode fill:#adca7b,stroke:#647f42,color:#1c1a20
  class shipping shippingNode
  classDef stockNode fill:#9bbeff,stroke:#5d73a8,color:#1c1a20
  class stock stockNode
  classDef storageNode fill:#fba587,stroke:#a36246,color:#1c1a20
  class storage storageNode
  classDef notificationsNode fill:#63d5bd,stroke:#1c8778,color:#1c1a20
  class notifications notificationsNode
  classDef partnersNode fill:#bca2c5,stroke:#703a86,color:#1c1a20
  class PSP,CAR partnersNode
  linkStyle default stroke:#727272,stroke-width:2px
```

## Access

```mermaid
---
config:
  htmlLabels: false
---
flowchart TD
  CUST[Customer]
  ADMIN[Administrator]
  CDN[Content cache]
  WAF[Web firewall]
  UI["Storefront"]
  ADM["Admin console"]
  CUST --> CDN
  CDN --> WAF
  WAF --> UI
  ADMIN --> ADM
  classDef accessNode fill:#c3affd,stroke:#7d68a4,color:#1c1a20
  class CUST,ADMIN,CDN,WAF accessNode
  classDef webNode fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  class UI,ADM webNode
  style UI stroke-dasharray:4 3
  style ADM stroke-dasharray:4 3
  linkStyle default stroke:#727272,stroke-width:2px
```

## Web

```mermaid
---
config:
  htmlLabels: false
  themeVariables:
    titleColor: "#1c1a20"
---
flowchart TD
  subgraph web [Web]
    UI[Storefront]
    ADM[Admin console]
    API[API gateway]
  end
  ADMIN["Administrator"]
  WAF["Web firewall"]
  OS["Order service"]
  REF["Refund service"]
  CACHE["Session cache"]
  WAF --> UI
  ADMIN --> ADM
  UI --> API
  ADM --> API
  API --> CACHE
  API --> OS
  ADM --> REF
  classDef accessNode fill:#c3affd,stroke:#7d68a4,color:#1c1a20
  class ADMIN,WAF accessNode
  classDef webNode fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  class UI,ADM,API webNode
  style web fill:#f7ede2,stroke:#946c2d,stroke-width:2px,color:#1c1a20
  classDef ordersNode fill:#58d1e5,stroke:#148396,color:#1c1a20
  class OS ordersNode
  classDef billingNode fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20
  class REF billingNode
  classDef storageNode fill:#fba587,stroke:#a36246,color:#1c1a20
  class CACHE storageNode
  style ADMIN stroke-dasharray:4 3
  style WAF stroke-dasharray:4 3
  style OS stroke-dasharray:4 3
  style REF stroke-dasharray:4 3
  style CACHE stroke-dasharray:4 3
  linkStyle default stroke:#727272,stroke-width:2px
```

## Orders

```mermaid
---
config:
  htmlLabels: false
  themeVariables:
    titleColor: "#1c1a20"
---
flowchart TD
  subgraph orders [Orders]
    OS[Order service]
    OQ[Order queue]
    OW[Order worker]
  end
  API["API gateway"]
  PS["Payment service"]
  SHS["Shipping service"]
  RES["Reservation service"]
  DB["Orders DB"]
  LOG["Audit log"]
  API --> OS
  OS --> OQ
  OQ --> OW
  OW --> PS
  OW --> RES
  OS --> DB
  OW --> SHS
  OS --> LOG
  classDef webNode fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  class API webNode
  classDef ordersNode fill:#58d1e5,stroke:#148396,color:#1c1a20
  class OS,OQ,OW ordersNode
  style orders fill:#e0f2f6,stroke:#148396,stroke-width:2px,color:#1c1a20
  classDef billingNode fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20
  class PS billingNode
  classDef shippingNode fill:#adca7b,stroke:#647f42,color:#1c1a20
  class SHS shippingNode
  classDef stockNode fill:#9bbeff,stroke:#5d73a8,color:#1c1a20
  class RES stockNode
  classDef storageNode fill:#fba587,stroke:#a36246,color:#1c1a20
  class DB,LOG storageNode
  style API stroke-dasharray:4 3
  style PS stroke-dasharray:4 3
  style SHS stroke-dasharray:4 3
  style RES stroke-dasharray:4 3
  style DB stroke-dasharray:4 3
  style LOG stroke-dasharray:4 3
  linkStyle default stroke:#727272,stroke-width:2px
```

## Billing

```mermaid
---
config:
  htmlLabels: false
  themeVariables:
    titleColor: "#1c1a20"
---
flowchart TD
  subgraph billing [Billing]
    PS[Payment service]
    INV[Invoice service]
    REF[Refund service]
  end
  ADM["Admin console"]
  OW["Order worker"]
  PDB["Payments DB"]
  MAIL["Email"]
  PSP["Card processor"]
  LOG["Audit log"]
  OW --> PS
  PS --> PDB
  PS --> PSP
  PS --> INV
  REF --> PS
  ADM --> REF
  INV --> MAIL
  PS --> LOG
  REF --> LOG
  classDef webNode fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  class ADM webNode
  classDef ordersNode fill:#58d1e5,stroke:#148396,color:#1c1a20
  class OW ordersNode
  classDef billingNode fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20
  class PS,INV,REF billingNode
  style billing fill:#f9eaf2,stroke:#9e5c7c,stroke-width:2px,color:#1c1a20
  classDef storageNode fill:#fba587,stroke:#a36246,color:#1c1a20
  class PDB,LOG storageNode
  classDef notificationsNode fill:#63d5bd,stroke:#1c8778,color:#1c1a20
  class MAIL notificationsNode
  classDef partnersNode fill:#bca2c5,stroke:#703a86,color:#1c1a20
  class PSP partnersNode
  style ADM stroke-dasharray:4 3
  style OW stroke-dasharray:4 3
  style PDB stroke-dasharray:4 3
  style MAIL stroke-dasharray:4 3
  style PSP stroke-dasharray:4 3
  style LOG stroke-dasharray:4 3
  linkStyle default stroke:#727272,stroke-width:2px
```

## Shipping

```mermaid
---
config:
  htmlLabels: false
  themeVariables:
    titleColor: "#1c1a20"
---
flowchart TD
  subgraph shipping [Shipping]
    SHS[Shipping service]
    LBL[Label printer]
    TRK[Tracking feed]
  end
  OW["Order worker"]
  SMS["Text message"]
  PUSH["Push alert"]
  CAR["Carrier"]
  OW --> SHS
  SHS --> LBL
  SHS --> CAR
  CAR --> TRK
  TRK --> SHS
  SHS --> SMS
  SHS --> PUSH
  classDef ordersNode fill:#58d1e5,stroke:#148396,color:#1c1a20
  class OW ordersNode
  classDef shippingNode fill:#adca7b,stroke:#647f42,color:#1c1a20
  class SHS,LBL,TRK shippingNode
  style shipping fill:#eef1e5,stroke:#647f42,stroke-width:2px,color:#1c1a20
  classDef notificationsNode fill:#63d5bd,stroke:#1c8778,color:#1c1a20
  class SMS,PUSH notificationsNode
  classDef partnersNode fill:#bca2c5,stroke:#703a86,color:#1c1a20
  class CAR partnersNode
  style OW stroke-dasharray:4 3
  style SMS stroke-dasharray:4 3
  style PUSH stroke-dasharray:4 3
  style CAR stroke-dasharray:4 3
  linkStyle default stroke:#727272,stroke-width:2px
```

## Stock

```mermaid
---
config:
  htmlLabels: false
---
flowchart TD
  SS[Stock service]
  WH[Warehouse feed]
  RES[Reservation service]
  SDB[(Stock DB)]
  OW["Order worker"]
  OW --> RES
  RES --> SS
  SS --> SDB
  WH --> SS
  classDef ordersNode fill:#58d1e5,stroke:#148396,color:#1c1a20
  class OW ordersNode
  classDef stockNode fill:#9bbeff,stroke:#5d73a8,color:#1c1a20
  class SS,WH,RES,SDB stockNode
  style OW stroke-dasharray:4 3
  linkStyle default stroke:#727272,stroke-width:2px
```

## Storage

```mermaid
---
config:
  htmlLabels: false
---
flowchart TD
  DB[(Orders DB)]
  PDB[(Payments DB)]
  CACHE[(Session cache)]
  LOG[Audit log]
  API["API gateway"]
  OS["Order service"]
  PS["Payment service"]
  REF["Refund service"]
  API --> CACHE
  OS --> DB
  PS --> PDB
  OS --> LOG
  PS --> LOG
  REF --> LOG
  classDef webNode fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  class API webNode
  classDef ordersNode fill:#58d1e5,stroke:#148396,color:#1c1a20
  class OS ordersNode
  classDef billingNode fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20
  class PS,REF billingNode
  classDef storageNode fill:#fba587,stroke:#a36246,color:#1c1a20
  class DB,PDB,CACHE,LOG storageNode
  style API stroke-dasharray:4 3
  style OS stroke-dasharray:4 3
  style PS stroke-dasharray:4 3
  style REF stroke-dasharray:4 3
  linkStyle default stroke:#727272,stroke-width:2px
```

## Notifications

```mermaid
---
config:
  htmlLabels: false
---
flowchart TD
  MAIL[Email]
  SMS[Text message]
  PUSH[Push alert]
  INV["Invoice service"]
  SHS["Shipping service"]
  INV --> MAIL
  SHS --> SMS
  SHS --> PUSH
  classDef billingNode fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20
  class INV billingNode
  classDef shippingNode fill:#adca7b,stroke:#647f42,color:#1c1a20
  class SHS shippingNode
  classDef notificationsNode fill:#63d5bd,stroke:#1c8778,color:#1c1a20
  class MAIL,SMS,PUSH notificationsNode
  style INV stroke-dasharray:4 3
  style SHS stroke-dasharray:4 3
  linkStyle default stroke:#727272,stroke-width:2px
```

## External services

```mermaid
---
config:
  htmlLabels: false
---
flowchart TD
  PSP[Card processor]
  CAR[Carrier]
  PS["Payment service"]
  SHS["Shipping service"]
  TRK["Tracking feed"]
  PS --> PSP
  SHS --> CAR
  CAR --> TRK
  classDef billingNode fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20
  class PS billingNode
  classDef shippingNode fill:#adca7b,stroke:#647f42,color:#1c1a20
  class SHS,TRK shippingNode
  classDef partnersNode fill:#bca2c5,stroke:#703a86,color:#1c1a20
  class PSP,CAR partnersNode
  style PS stroke-dasharray:4 3
  style SHS stroke-dasharray:4 3
  style TRK stroke-dasharray:4 3
  linkStyle default stroke:#727272,stroke-width:2px
```
