# Shop architecture

Expected VCS: 62.7 from 29 nodes, 32 edges and four author subgraphs.

The diagram is split into an overview and one detail per author subgraph.
Each color marks one responsibility and keeps it in every view:

- amber for Web
- cyan for Orders
- pink for Billing
- green for Shipping
- periwinkle for stock
- orange for data and records
- teal for messaging
- magenta for partners

People, the content cache and the web firewall stay neutral grey.
A dashed outline marks a boundary stub, a node drawn in full in another view.

## Overview of the shop

Each author subgraph folds into one node, and every relationship between groups stays visible.

```mermaid
---
config:
  theme: base
  look: classic
  themeVariables:
    primaryColor: '#f3f3f3'
    primaryTextColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    textColor: '#1a1818'
---
flowchart TD
  CUST[Customer]
  ADMIN[Administrator]
  CDN[Content cache]
  WAF[Web firewall]
  WEB[[Web]]
  ORD[[Orders]]
  BIL[[Billing]]
  SHP[[Shipping]]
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
  ORD --> BIL
  ORD --> RES
  ORD --> DB
  BIL --> PDB
  BIL --> PSP
  WEB --> BIL
  BIL --> MAIL
  RES --> SS
  SS --> SDB
  WH --> SS
  ORD --> SHP
  SHP --> CAR
  CAR --> SHP
  SHP --> SMS
  SHP --> PUSH
  ORD --> LOG
  BIL --> LOG
  classDef neutral fill:#f3f3f3,stroke:#878787,color:#1a1818
  classDef web fill:#ffc000,stroke:#9b7800,color:#1a1818
  classDef orders fill:#70dcff,stroke:#3189a8,color:#1a1818
  classDef billing fill:#ffb2c9,stroke:#a66979,color:#1a1818
  classDef shipping fill:#92e56f,stroke:#459238,color:#1a1818
  classDef stock fill:#bbc8ff,stroke:#747aa5,color:#1a1818
  classDef records fill:#ffb98f,stroke:#a4704b,color:#1a1818
  classDef messaging fill:#00e9e0,stroke:#00908f,color:#1a1818
  classDef partner fill:#ffa7fe,stroke:#a85fa1,color:#1a1818
  class CUST,ADMIN,CDN,WAF neutral
  class WEB web
  class ORD orders
  class BIL billing
  class SHP shipping
  class SS,WH,RES stock
  class DB,PDB,SDB,CACHE,LOG records
  class MAIL,SMS,PUSH messaging
  class PSP,CAR partner
```

## Web detail

The Storefront and the Admin console both call the API gateway.

```mermaid
---
config:
  theme: base
  look: classic
  themeVariables:
    primaryColor: '#f3f3f3'
    primaryTextColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    textColor: '#1a1818'
    titleColor: '#1a1818'
---
flowchart TD
  ADMIN[Administrator]
  WAF[Web firewall]
  subgraph web [Web]
    UI[Storefront]
    ADM[Admin console]
    API[API gateway]
  end
  OS[Order service]
  REF[Refund service]
  CACHE[(Session cache)]
  WAF --> UI
  ADMIN --> ADM
  UI --> API
  ADM --> API
  API --> CACHE
  API --> OS
  ADM --> REF
  classDef web fill:#ffc000,stroke:#9b7800,color:#1a1818
  classDef neutralStub fill:#f3f3f3,stroke:#878787,color:#1a1818,stroke-dasharray:4
  classDef ordersStub fill:#e8f9ff,stroke:#3189a8,color:#1a1818,stroke-dasharray:4
  classDef billingStub fill:#fff3f6,stroke:#a66979,color:#1a1818,stroke-dasharray:4
  classDef recordsStub fill:#fff4ed,stroke:#a4704b,color:#1a1818,stroke-dasharray:4
  class UI,ADM,API web
  class ADMIN,WAF neutralStub
  class OS ordersStub
  class REF billingStub
  class CACHE recordsStub
  style web fill:#fff5d6,stroke:#c39500,stroke-width:2px,color:#1a1818
```

## Orders detail

The Order service feeds the Order queue, and the Order worker calls billing, stock and shipping.

```mermaid
---
config:
  theme: base
  look: classic
  themeVariables:
    primaryColor: '#f3f3f3'
    primaryTextColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    textColor: '#1a1818'
    titleColor: '#1a1818'
---
flowchart TD
  API[API gateway]
  subgraph orders [Orders]
    OS[Order service]
    OQ[Order queue]
    OW[Order worker]
  end
  PS[Payment service]
  SHS[Shipping service]
  RES[Reservation service]
  DB[(Orders DB)]
  LOG[Audit log]
  API --> OS
  OS --> OQ
  OQ --> OW
  OW --> PS
  OW --> RES
  OS --> DB
  OW --> SHS
  OS --> LOG
  classDef orders fill:#70dcff,stroke:#3189a8,color:#1a1818
  classDef webStub fill:#fff5d6,stroke:#9b7800,color:#1a1818,stroke-dasharray:4
  classDef billingStub fill:#fff3f6,stroke:#a66979,color:#1a1818,stroke-dasharray:4
  classDef shippingStub fill:#edfbe8,stroke:#459238,color:#1a1818,stroke-dasharray:4
  classDef stockStub fill:#f4f6ff,stroke:#747aa5,color:#1a1818,stroke-dasharray:4
  classDef recordsStub fill:#fff4ed,stroke:#a4704b,color:#1a1818,stroke-dasharray:4
  class OS,OQ,OW orders
  class API webStub
  class PS billingStub
  class SHS shippingStub
  class RES stockStub
  class DB,LOG recordsStub
  style orders fill:#e8f9ff,stroke:#39abcf,stroke-width:2px,color:#1a1818
```

## Billing detail

The Payment service calls the Card processor, and the Admin console reaches it through the Refund service.

```mermaid
---
config:
  theme: base
  look: classic
  themeVariables:
    primaryColor: '#f3f3f3'
    primaryTextColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    textColor: '#1a1818'
    titleColor: '#1a1818'
---
flowchart TD
  ADM[Admin console]
  OW[Order worker]
  subgraph billing [Billing]
    PS[Payment service]
    INV[Invoice service]
    REF[Refund service]
  end
  PDB[(Payments DB)]
  MAIL[Email]
  PSP[Card processor]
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
  classDef billing fill:#ffb2c9,stroke:#a66979,color:#1a1818
  classDef webStub fill:#fff5d6,stroke:#9b7800,color:#1a1818,stroke-dasharray:4
  classDef ordersStub fill:#e8f9ff,stroke:#3189a8,color:#1a1818,stroke-dasharray:4
  classDef recordsStub fill:#fff4ed,stroke:#a4704b,color:#1a1818,stroke-dasharray:4
  classDef messagingStub fill:#d6fbfa,stroke:#00908f,color:#1a1818,stroke-dasharray:4
  classDef partnerStub fill:#fff1ff,stroke:#a85fa1,color:#1a1818,stroke-dasharray:4
  class PS,INV,REF billing
  class ADM webStub
  class OW ordersStub
  class PDB,LOG recordsStub
  class MAIL messagingStub
  class PSP partnerStub
  style billing fill:#fff3f6,stroke:#ce8399,stroke-width:2px,color:#1a1818
```

## Shipping detail

The Shipping service calls the Label printer, the Carrier and two message channels, and the Tracking feed reports back.

```mermaid
---
config:
  theme: base
  look: classic
  themeVariables:
    primaryColor: '#f3f3f3'
    primaryTextColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    textColor: '#1a1818'
    titleColor: '#1a1818'
---
flowchart TD
  OW[Order worker]
  subgraph shipping [Shipping]
    SHS[Shipping service]
    LBL[Label printer]
    TRK[Tracking feed]
  end
  SMS[Text message]
  PUSH[Push alert]
  CAR[Carrier]
  OW --> SHS
  SHS --> LBL
  SHS --> CAR
  CAR --> TRK
  TRK --> SHS
  SHS --> SMS
  SHS --> PUSH
  classDef shipping fill:#92e56f,stroke:#459238,color:#1a1818
  classDef ordersStub fill:#e8f9ff,stroke:#3189a8,color:#1a1818,stroke-dasharray:4
  classDef messagingStub fill:#d6fbfa,stroke:#00908f,color:#1a1818,stroke-dasharray:4
  classDef partnerStub fill:#fff1ff,stroke:#a85fa1,color:#1a1818,stroke-dasharray:4
  class SHS,LBL,TRK shipping
  class OW ordersStub
  class SMS,PUSH messagingStub
  class CAR partnerStub
  style shipping fill:#edfbe8,stroke:#5eb53f,stroke-width:2px,color:#1a1818
```
