# Shop architecture

The single diagram scored VCS 62.7 from 29 nodes, 32 edges and four author subgraphs.
This version splits it into one overview and one detail for each of the four groups.
Together the five views keep every service and every relationship.

Color marks responsibility, and it means the same thing in every view.
Amber is Web, blue is Orders, pink is Billing and green is Shipping.
Each data store takes the color of the group that writes to it.
Periwinkle is stock, orange is the way in for people, teal is outbound messages and violet is an outside partner.
Grey marks the audit log, which three groups share.

## Overview of groups and shared services

Each group folds to one node here, and every relationship that crosses a group boundary stays.

```mermaid
flowchart TD
  CUST[Customer]
  ADMIN[Administrator]
  CDN[Content cache]
  WAF[Web firewall]
  WEB[["Web"]]
  ORD[["Orders"]]
  BIL[["Billing"]]
  SHP[["Shipping"]]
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
  linkStyle default stroke:#767676,stroke-width:2px
  classDef entry fill:#ffb98f,color:#1a1818,stroke:#a4704b,stroke-width:2px
  classDef web fill:#ffc000,color:#1a1818,stroke:#9b7800,stroke-width:2px
  classDef orders fill:#70dcff,color:#1a1818,stroke:#3189a8,stroke-width:2px
  classDef billing fill:#ffb2c9,color:#1a1818,stroke:#a66979,stroke-width:2px
  classDef shipping fill:#92e56f,color:#1a1818,stroke:#459238,stroke-width:2px
  classDef stock fill:#bbc8ff,color:#1a1818,stroke:#747aa5,stroke-width:2px
  classDef notify fill:#00e9e0,color:#1a1818,stroke:#00908f,stroke-width:2px
  classDef partner fill:#ffa7fe,color:#1a1818,stroke:#a85fa1,stroke-width:2px
  classDef shared fill:#ebebeb,color:#1a1818,stroke:#878787,stroke-width:2px
  class CUST,ADMIN,CDN,WAF entry
  class WEB,CACHE web
  class ORD,DB orders
  class BIL,PDB billing
  class SHP shipping
  class SS,WH,RES,SDB stock
  class MAIL,SMS,PUSH notify
  class PSP,CAR partner
  class LOG shared
```

## Web detail

The storefront and the admin console both reach the API gateway, and the admin console also starts refunds.
Dashed nodes are stubs for services outside the group.

```mermaid
flowchart TD
  s1(["Web firewall"])
  s2(["Administrator"])
  subgraph web [Web]
    UI[Storefront]
    ADM[Admin console]
    API[API gateway]
  end
  s3(["Session cache"])
  s4(["Order service (in Orders)"])
  s5(["Refund service (in Billing)"])
  s1 --> UI
  s2 --> ADM
  UI --> API
  ADM --> API
  API --> s3
  API --> s4
  ADM --> s5
  linkStyle default stroke:#767676,stroke-width:2px
  classDef web fill:#ffc000,color:#1a1818,stroke:#9b7800,stroke-width:2px
  classDef entryStub fill:#fff4ed,color:#1a1818,stroke:#a4704b,stroke-width:2px,stroke-dasharray:4
  classDef webStub fill:#fff5d6,color:#1a1818,stroke:#9b7800,stroke-width:2px,stroke-dasharray:4
  classDef ordersStub fill:#e8f9ff,color:#1a1818,stroke:#3189a8,stroke-width:2px,stroke-dasharray:4
  classDef billingStub fill:#fff3f6,color:#1a1818,stroke:#a66979,stroke-width:2px,stroke-dasharray:4
  class UI,ADM,API web
  class s1,s2 entryStub
  class s3 webStub
  class s4 ordersStub
  class s5 billingStub
  style web fill:#fff5d6,color:#1a1818,stroke:#9b7800,stroke-width:2px
```

## Orders detail

The order service queues each order, and the order worker hands it on to payment, stock reservation and shipping.

```mermaid
flowchart TD
  s1(["API gateway (in Web)"])
  subgraph orders [Orders]
    OS[Order service]
    OQ[Order queue]
    OW[Order worker]
  end
  s2(["Orders DB"])
  s3(["Audit log"])
  s4(["Payment service (in Billing)"])
  s5(["Reservation service"])
  s6(["Shipping service (in Shipping)"])
  s1 --> OS
  OS --> OQ
  OQ --> OW
  OW --> s4
  OW --> s5
  OS --> s2
  OW --> s6
  OS --> s3
  linkStyle default stroke:#767676,stroke-width:2px
  classDef orders fill:#70dcff,color:#1a1818,stroke:#3189a8,stroke-width:2px
  classDef webStub fill:#fff5d6,color:#1a1818,stroke:#9b7800,stroke-width:2px,stroke-dasharray:4
  classDef ordersStub fill:#e8f9ff,color:#1a1818,stroke:#3189a8,stroke-width:2px,stroke-dasharray:4
  classDef billingStub fill:#fff3f6,color:#1a1818,stroke:#a66979,stroke-width:2px,stroke-dasharray:4
  classDef shippingStub fill:#eefbe8,color:#1a1818,stroke:#459238,stroke-width:2px,stroke-dasharray:4
  classDef stockStub fill:#f4f6ff,color:#1a1818,stroke:#747aa5,stroke-width:2px,stroke-dasharray:4
  classDef sharedStub fill:#f5f5f5,color:#1a1818,stroke:#878787,stroke-width:2px,stroke-dasharray:4
  class OS,OQ,OW orders
  class s1 webStub
  class s2 ordersStub
  class s3 sharedStub
  class s4 billingStub
  class s5 stockStub
  class s6 shippingStub
  style orders fill:#e8f9ff,color:#1a1818,stroke:#3189a8,stroke-width:2px
```

## Billing detail

The payment service charges the card processor and raises invoices, and refunds return through it.

```mermaid
flowchart TD
  s1(["Order worker (in Orders)"])
  s2(["Admin console (in Web)"])
  subgraph billing [Billing]
    PS[Payment service]
    INV[Invoice service]
    REF[Refund service]
  end
  s3(["Payments DB"])
  s4(["Card processor"])
  s5(["Email"])
  s6(["Audit log"])
  s1 --> PS
  PS --> s3
  PS --> s4
  PS --> INV
  REF --> PS
  s2 --> REF
  INV --> s5
  PS --> s6
  REF --> s6
  linkStyle default stroke:#767676,stroke-width:2px
  classDef billing fill:#ffb2c9,color:#1a1818,stroke:#a66979,stroke-width:2px
  classDef webStub fill:#fff5d6,color:#1a1818,stroke:#9b7800,stroke-width:2px,stroke-dasharray:4
  classDef ordersStub fill:#e8f9ff,color:#1a1818,stroke:#3189a8,stroke-width:2px,stroke-dasharray:4
  classDef billingStub fill:#fff3f6,color:#1a1818,stroke:#a66979,stroke-width:2px,stroke-dasharray:4
  classDef notifyStub fill:#d6fbfa,color:#1a1818,stroke:#00908f,stroke-width:2px,stroke-dasharray:4
  classDef partnerStub fill:#fff1ff,color:#1a1818,stroke:#a85fa1,stroke-width:2px,stroke-dasharray:4
  classDef sharedStub fill:#f5f5f5,color:#1a1818,stroke:#878787,stroke-width:2px,stroke-dasharray:4
  class PS,INV,REF billing
  class s1 ordersStub
  class s2 webStub
  class s3 billingStub
  class s4 partnerStub
  class s5 notifyStub
  class s6 sharedStub
  style billing fill:#fff3f6,color:#1a1818,stroke:#a66979,stroke-width:2px
```

## Shipping detail

The shipping service prints labels, books the carrier and alerts the customer, while the carrier's tracking feed reports back.

```mermaid
flowchart LR
  s1(["Order worker (in Orders)"])
  subgraph shipping [Shipping]
    SHS[Shipping service]
    LBL[Label printer]
    TRK[Tracking feed]
  end
  s2(["Carrier"])
  s3(["Text message"])
  s4(["Push alert"])
  s1 --> SHS
  SHS --> LBL
  SHS --> s2
  s2 --> TRK
  TRK --> SHS
  SHS --> s3
  SHS --> s4
  linkStyle default stroke:#767676,stroke-width:2px
  classDef shipping fill:#92e56f,color:#1a1818,stroke:#459238,stroke-width:2px
  classDef ordersStub fill:#e8f9ff,color:#1a1818,stroke:#3189a8,stroke-width:2px,stroke-dasharray:4
  classDef notifyStub fill:#d6fbfa,color:#1a1818,stroke:#00908f,stroke-width:2px,stroke-dasharray:4
  classDef partnerStub fill:#fff1ff,color:#1a1818,stroke:#a85fa1,stroke-width:2px,stroke-dasharray:4
  class SHS,LBL,TRK shipping
  class s1 ordersStub
  class s2 partnerStub
  class s3,s4 notifyStub
  style shipping fill:#eefbe8,color:#1a1818,stroke:#459238,stroke-width:2px
```
