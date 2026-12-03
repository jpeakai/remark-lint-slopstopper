# Checkout ledger storage detail

Family detector: `er`.

The checkout ledger stores sixteen entities in five groups.
Each group keeps its color in every view:

- **Customer**, in blue, holds customers and their addresses.
- **Cart and stock**, in amber, holds the products a buyer puts in a cart and the stock reserved for them.
- **Order**, in cyan, holds orders, order lines and audit events.
- **Payment**, in pink, holds payments, payment attempts and refunds.
- **Fulfilment and returns**, in orange, holds shipments, shipment items and returns.

The overview names every entity and every relationship with its cardinality.
Each detail view below then lists one group's entities with all their attribute rows.
An entity from another group appears there as a Name Stub, drawn with its name only.

## Overview of every entity and relationship

```mermaid
---
config:
  theme: base
  themeVariables:
    background: '#ffffff'
    primaryColor: '#ffffff'
    mainBkg: '#ffffff'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    tertiaryColor: '#ffffff'
    edgeLabelBackground: '#ffffff'
    rowOdd: '#ffffff'
    rowEven: '#f4f4f4'
---
erDiagram
  CUSTOMER ||--o{ ADDRESS : has
  CUSTOMER ||--o{ CART : opens
  CART ||--|{ CART_LINE : contains
  PRODUCT ||--o{ CART_LINE : selected
  PRODUCT ||--o{ INVENTORY : stocked
  CART_LINE ||--o{ RESERVATION : holds
  INVENTORY ||--o{ RESERVATION : allocates
  CUSTOMER ||--o{ ORDER : places
  ADDRESS ||--o{ ORDER : ships_to
  ORDER ||--|{ ORDER_LINE : contains
  PRODUCT ||--o{ ORDER_LINE : identifies
  ORDER ||--o{ PAYMENT : records
  PAYMENT ||--|{ PAYMENT_ATTEMPT : attempts
  PAYMENT ||--o{ REFUND : refunds
  ORDER ||--o{ SHIPMENT : dispatches
  SHIPMENT ||--|{ SHIPMENT_ITEM : contains
  ORDER_LINE ||--o{ SHIPMENT_ITEM : fulfils
  ORDER_LINE ||--o{ RETURN : returned
  RETURN ||--o| REFUND : settles
  ORDER ||--o{ AUDIT_EVENT : audits
  classDef customer fill:#f4f6ff,stroke:#5d6183,stroke-width:2px,color:#1a1818
  classDef cart fill:#fff5d6,stroke:#7b6100,stroke-width:2px,color:#1a1818
  classDef order fill:#e8f9ff,stroke:#2c6d86,stroke-width:2px,color:#1a1818
  classDef payment fill:#fff1ff,stroke:#874c7e,stroke-width:2px,color:#1a1818
  classDef fulfilment fill:#fff4ed,stroke:#825a3c,stroke-width:2px,color:#1a1818
  class CUSTOMER,ADDRESS customer
  class CART,CART_LINE,PRODUCT,INVENTORY,RESERVATION cart
  class ORDER,ORDER_LINE,AUDIT_EVENT order
  class PAYMENT,PAYMENT_ATTEMPT,REFUND payment
  class SHIPMENT,SHIPMENT_ITEM,RETURN fulfilment
```

## Customer detail

A customer has addresses, and both feed the order group.

```mermaid
---
config:
  theme: base
  themeVariables:
    background: '#ffffff'
    primaryColor: '#ffffff'
    mainBkg: '#ffffff'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    tertiaryColor: '#ffffff'
    edgeLabelBackground: '#ffffff'
    rowOdd: '#ffffff'
    rowEven: '#f4f6ff'
---
erDiagram
  CUSTOMER ||--o{ ADDRESS : has
  CUSTOMER ||--o{ CART : opens
  CUSTOMER ||--o{ ORDER : places
  ADDRESS ||--o{ ORDER : ships_to
  CUSTOMER {
    string customer_id PK
    string email UK
    string full_name
    string phone
    string loyalty_tier
    string country
    boolean marketing_opt_in
    datetime created_at
    datetime updated_at
    string status
  }
  ADDRESS {
    string address_id PK
    string customer_id FK
    string recipient
    string street
    string city
    string region
    string postal_code
    string country
    boolean default_shipping
    datetime verified_at
  }
  classDef customer fill:#f4f6ff,stroke:#5d6183,stroke-width:2px,color:#1a1818
  classDef cart fill:#fff5d6,stroke:#7b6100,stroke-width:2px,color:#1a1818
  classDef order fill:#e8f9ff,stroke:#2c6d86,stroke-width:2px,color:#1a1818
  class CUSTOMER,ADDRESS customer
  class CART cart
  class ORDER order
```

## Cart and stock detail

A cart holds lines for products, and each line reserves stock from an inventory record.

```mermaid
---
config:
  theme: base
  themeVariables:
    background: '#ffffff'
    primaryColor: '#ffffff'
    mainBkg: '#ffffff'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    tertiaryColor: '#ffffff'
    edgeLabelBackground: '#ffffff'
    rowOdd: '#ffffff'
    rowEven: '#fff5d6'
---
erDiagram
  CUSTOMER ||--o{ CART : opens
  CART ||--|{ CART_LINE : contains
  PRODUCT ||--o{ CART_LINE : selected
  PRODUCT ||--o{ INVENTORY : stocked
  CART_LINE ||--o{ RESERVATION : holds
  INVENTORY ||--o{ RESERVATION : allocates
  PRODUCT ||--o{ ORDER_LINE : identifies
  CART {
    string cart_id PK
    string customer_id FK
    string currency
    decimal subtotal
    decimal tax_total
    decimal shipping_total
    string promotion_code
    string channel
    datetime expires_at
    string status
  }
  CART_LINE {
    string cart_line_id PK
    string cart_id FK
    string sku FK
    int quantity
    decimal unit_price
    decimal tax_amount
    decimal discount_amount
    string fulfilment_region
    datetime added_at
    datetime updated_at
  }
  PRODUCT {
    string sku PK
    string product_name
    string category
    string brand
    decimal list_price
    string currency
    int weight_grams
    boolean hazardous
    string lifecycle_status
    datetime updated_at
  }
  INVENTORY {
    string inventory_id PK
    string sku FK
    string warehouse_code
    int on_hand
    int reserved
    int available
    int reorder_point
    string stock_status
    datetime counted_at
    datetime updated_at
  }
  RESERVATION {
    string reservation_id PK
    string cart_line_id FK
    string inventory_id FK
    int quantity
    string owner_token
    string idempotency_key UK
    datetime created_at
    datetime expires_at
    datetime released_at
    string status
  }
  classDef customer fill:#f4f6ff,stroke:#5d6183,stroke-width:2px,color:#1a1818
  classDef cart fill:#fff5d6,stroke:#7b6100,stroke-width:2px,color:#1a1818
  classDef order fill:#e8f9ff,stroke:#2c6d86,stroke-width:2px,color:#1a1818
  class CUSTOMER customer
  class CART,CART_LINE,PRODUCT,INVENTORY,RESERVATION cart
  class ORDER_LINE order
```

## Order detail

An order contains its lines and audit events, and links out to every other group.

```mermaid
---
config:
  theme: base
  themeVariables:
    background: '#ffffff'
    primaryColor: '#ffffff'
    mainBkg: '#ffffff'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    tertiaryColor: '#ffffff'
    edgeLabelBackground: '#ffffff'
    rowOdd: '#ffffff'
    rowEven: '#e8f9ff'
---
erDiagram
  CUSTOMER ||--o{ ORDER : places
  ADDRESS ||--o{ ORDER : ships_to
  ORDER ||--|{ ORDER_LINE : contains
  PRODUCT ||--o{ ORDER_LINE : identifies
  ORDER ||--o{ PAYMENT : records
  ORDER ||--o{ SHIPMENT : dispatches
  ORDER_LINE ||--o{ SHIPMENT_ITEM : fulfils
  ORDER_LINE ||--o{ RETURN : returned
  ORDER ||--o{ AUDIT_EVENT : audits
  ORDER {
    string order_id PK
    string customer_id FK
    string address_id FK
    string source_cart_id
    string currency
    decimal grand_total
    string channel
    string status
    datetime placed_at
    datetime confirmed_at
  }
  ORDER_LINE {
    string order_line_id PK
    string order_id FK
    string sku FK
    int quantity
    decimal unit_price
    decimal tax_amount
    decimal discount_amount
    string fulfilment_status
    datetime promised_at
    datetime fulfilled_at
  }
  AUDIT_EVENT {
    string audit_event_id PK
    string order_id FK
    string actor_id
    string action
    string correlation_id
    string source_system
    string previous_status
    string next_status
    datetime occurred_at
    datetime recorded_at
  }
  classDef customer fill:#f4f6ff,stroke:#5d6183,stroke-width:2px,color:#1a1818
  classDef cart fill:#fff5d6,stroke:#7b6100,stroke-width:2px,color:#1a1818
  classDef order fill:#e8f9ff,stroke:#2c6d86,stroke-width:2px,color:#1a1818
  classDef payment fill:#fff1ff,stroke:#874c7e,stroke-width:2px,color:#1a1818
  classDef fulfilment fill:#fff4ed,stroke:#825a3c,stroke-width:2px,color:#1a1818
  class CUSTOMER,ADDRESS customer
  class PRODUCT cart
  class ORDER,ORDER_LINE,AUDIT_EVENT order
  class PAYMENT payment
  class SHIPMENT,SHIPMENT_ITEM,RETURN fulfilment
```

## Payment detail

A payment records its provider attempts and any refunds, which a return can settle.

```mermaid
---
config:
  theme: base
  themeVariables:
    background: '#ffffff'
    primaryColor: '#ffffff'
    mainBkg: '#ffffff'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    tertiaryColor: '#ffffff'
    edgeLabelBackground: '#ffffff'
    rowOdd: '#ffffff'
    rowEven: '#fff1ff'
---
erDiagram
  ORDER ||--o{ PAYMENT : records
  PAYMENT ||--|{ PAYMENT_ATTEMPT : attempts
  PAYMENT ||--o{ REFUND : refunds
  RETURN ||--o| REFUND : settles
  PAYMENT {
    string payment_id PK
    string order_id FK
    string provider_reference UK
    string currency
    decimal authorized_amount
    decimal captured_amount
    decimal refunded_amount
    string status
    datetime authorized_at
    datetime captured_at
  }
  PAYMENT_ATTEMPT {
    string attempt_id PK
    string payment_id FK
    string idempotency_key UK
    string provider_code
    int attempt_number
    decimal requested_amount
    string response_code
    string outcome
    datetime started_at
    datetime completed_at
  }
  REFUND {
    string refund_id PK
    string payment_id FK
    string return_id FK
    string provider_reference UK
    decimal amount
    string currency
    string reason
    string status
    datetime requested_at
    datetime completed_at
  }
  classDef order fill:#e8f9ff,stroke:#2c6d86,stroke-width:2px,color:#1a1818
  classDef payment fill:#fff1ff,stroke:#874c7e,stroke-width:2px,color:#1a1818
  classDef fulfilment fill:#fff4ed,stroke:#825a3c,stroke-width:2px,color:#1a1818
  class ORDER order
  class PAYMENT,PAYMENT_ATTEMPT,REFUND payment
  class RETURN fulfilment
```

## Fulfilment and returns detail

A shipment carries items for order lines, and a returned order line can settle a refund.

```mermaid
---
config:
  theme: base
  themeVariables:
    background: '#ffffff'
    primaryColor: '#ffffff'
    mainBkg: '#ffffff'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    primaryBorderColor: '#878787'
    lineColor: '#878787'
    tertiaryColor: '#ffffff'
    edgeLabelBackground: '#ffffff'
    rowOdd: '#ffffff'
    rowEven: '#fff4ed'
---
erDiagram
  ORDER ||--o{ SHIPMENT : dispatches
  SHIPMENT ||--|{ SHIPMENT_ITEM : contains
  ORDER_LINE ||--o{ SHIPMENT_ITEM : fulfils
  ORDER_LINE ||--o{ RETURN : returned
  RETURN ||--o| REFUND : settles
  SHIPMENT {
    string shipment_id PK
    string order_id FK
    string carrier_code
    string service_level
    string tracking_number UK
    string warehouse_code
    string status
    datetime booked_at
    datetime dispatched_at
    datetime delivered_at
  }
  SHIPMENT_ITEM {
    string shipment_item_id PK
    string shipment_id FK
    string order_line_id FK
    int quantity
    string parcel_reference
    int parcel_weight_grams
    string packaging_type
    string scan_status
    datetime packed_at
    datetime scanned_at
  }
  RETURN {
    string return_id PK
    string order_line_id FK
    int quantity
    string reason
    string inspection_outcome
    string destination_warehouse
    string status
    datetime requested_at
    datetime received_at
    datetime inspected_at
  }
  classDef order fill:#e8f9ff,stroke:#2c6d86,stroke-width:2px,color:#1a1818
  classDef payment fill:#fff1ff,stroke:#874c7e,stroke-width:2px,color:#1a1818
  classDef fulfilment fill:#fff4ed,stroke:#825a3c,stroke-width:2px,color:#1a1818
  class ORDER,ORDER_LINE order
  class SHIPMENT,SHIPMENT_ITEM,RETURN fulfilment
  class REFUND payment
```
