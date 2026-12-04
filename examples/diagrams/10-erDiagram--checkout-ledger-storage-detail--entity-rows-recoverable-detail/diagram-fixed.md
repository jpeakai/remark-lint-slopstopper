# Checkout ledger storage detail

Family detector: `er`.

The ledger has sixteen entities in five groups.
The overview shows every entity and every relationship without attribute rows.
Each detail view then lists the full rows for one group.
A dashed outline marks a stub: an entity from another group, shown by name only.

| Group | Entities |
|---|---|
| Customer and cart | CUSTOMER, ADDRESS, CART, CART_LINE |
| Catalogue and stock | PRODUCT, INVENTORY, RESERVATION |
| Orders | ORDER, ORDER_LINE, AUDIT_EVENT |
| Payments | PAYMENT, PAYMENT_ATTEMPT, REFUND |
| Fulfilment and returns | SHIPMENT, SHIPMENT_ITEM, RETURN |

## Overview of all entities and relationships

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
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
  style CUSTOMER fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  style ADDRESS fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  style CART fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  style CART_LINE fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  style PRODUCT fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  style INVENTORY fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  style RESERVATION fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  style ORDER fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  style ORDER_LINE fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  style AUDIT_EVENT fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  style PAYMENT fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  style PAYMENT_ATTEMPT fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  style REFUND fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  style SHIPMENT fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  style SHIPMENT_ITEM fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  style RETURN fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
```

## Customer and cart detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
erDiagram
  CUSTOMER ||--o{ ADDRESS : has
  CUSTOMER ||--o{ CART : opens
  CART ||--|{ CART_LINE : contains
  PRODUCT ||--o{ CART_LINE : selected
  CART_LINE ||--o{ RESERVATION : holds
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
  style CUSTOMER fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  style ADDRESS fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  style CART fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  style CART_LINE fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  style PRODUCT fill:#70dcff29,stroke:#70dcff,stroke-width:2px,stroke-dasharray:4
  style RESERVATION fill:#70dcff29,stroke:#70dcff,stroke-width:2px,stroke-dasharray:4
  style ORDER fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px,stroke-dasharray:4
```

## Catalogue and stock detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
erDiagram
  PRODUCT ||--o{ INVENTORY : stocked
  INVENTORY ||--o{ RESERVATION : allocates
  PRODUCT ||--o{ CART_LINE : selected
  CART_LINE ||--o{ RESERVATION : holds
  PRODUCT ||--o{ ORDER_LINE : identifies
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
  style PRODUCT fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  style INVENTORY fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  style RESERVATION fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  style CART_LINE fill:#ffc00029,stroke:#ffc000,stroke-width:2px,stroke-dasharray:4
  style ORDER_LINE fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px,stroke-dasharray:4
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
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
erDiagram
  ORDER ||--|{ ORDER_LINE : contains
  ORDER ||--o{ AUDIT_EVENT : audits
  CUSTOMER ||--o{ ORDER : places
  ADDRESS ||--o{ ORDER : ships_to
  PRODUCT ||--o{ ORDER_LINE : identifies
  ORDER ||--o{ PAYMENT : records
  ORDER ||--o{ SHIPMENT : dispatches
  ORDER_LINE ||--o{ SHIPMENT_ITEM : fulfils
  ORDER_LINE ||--o{ RETURN : returned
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
  style ORDER fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  style ORDER_LINE fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  style AUDIT_EVENT fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  style CUSTOMER fill:#ffc00029,stroke:#ffc000,stroke-width:2px,stroke-dasharray:4
  style ADDRESS fill:#ffc00029,stroke:#ffc000,stroke-width:2px,stroke-dasharray:4
  style PRODUCT fill:#70dcff29,stroke:#70dcff,stroke-width:2px,stroke-dasharray:4
  style PAYMENT fill:#92e56f29,stroke:#92e56f,stroke-width:2px,stroke-dasharray:4
  style SHIPMENT fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px,stroke-dasharray:4
  style SHIPMENT_ITEM fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px,stroke-dasharray:4
  style RETURN fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px,stroke-dasharray:4
```

## Payments detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
erDiagram
  PAYMENT ||--|{ PAYMENT_ATTEMPT : attempts
  PAYMENT ||--o{ REFUND : refunds
  ORDER ||--o{ PAYMENT : records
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
  style PAYMENT fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  style PAYMENT_ATTEMPT fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  style REFUND fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  style ORDER fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px,stroke-dasharray:4
  style RETURN fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px,stroke-dasharray:4
```

## Fulfilment and returns detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
erDiagram
  SHIPMENT ||--|{ SHIPMENT_ITEM : contains
  ORDER ||--o{ SHIPMENT : dispatches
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
  style SHIPMENT fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  style SHIPMENT_ITEM fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  style RETURN fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  style ORDER fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px,stroke-dasharray:4
  style ORDER_LINE fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px,stroke-dasharray:4
  style REFUND fill:#92e56f29,stroke:#92e56f,stroke-width:2px,stroke-dasharray:4
```
