# Checkout ledger storage detail

Family detector: `er`.

The model is split into one overview and five detail views.
The overview keeps all sixteen entities and all twenty relationships without their rows.
Each detail adds the rows for one group and draws entities from other groups as name-only stubs.

## Overview of all entity groups

```mermaid
---
config: {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
---
erDiagram
  CUSTOMER
  ADDRESS
  CART
  CART_LINE
  PRODUCT
  INVENTORY
  RESERVATION
  ORDER
  ORDER_LINE
  PAYMENT
  PAYMENT_ATTEMPT
  REFUND
  SHIPMENT
  SHIPMENT_ITEM
  RETURN
  AUDIT_EVENT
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
  style CUSTOMER fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  style ADDRESS fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  style CART fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style CART_LINE fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style PRODUCT fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style INVENTORY fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style RESERVATION fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style ORDER fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  style ORDER_LINE fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  style PAYMENT fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  style PAYMENT_ATTEMPT fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  style REFUND fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  style SHIPMENT fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  style SHIPMENT_ITEM fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  style RETURN fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  style AUDIT_EVENT fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
```

## Customer and address

This view holds the rows for these entities:

- `CUSTOMER`
- `ADDRESS`

```mermaid
---
config: {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
---
erDiagram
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
  CART
  ORDER
  CUSTOMER ||--o{ ADDRESS : has
  CUSTOMER ||--o{ CART : opens
  CUSTOMER ||--o{ ORDER : places
  ADDRESS ||--o{ ORDER : ships_to
  style CUSTOMER fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  style ADDRESS fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  style CART fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style ORDER fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
```

## Cart, product and stock

This view holds the rows for these entities:

- `CART`
- `CART_LINE`
- `PRODUCT`
- `INVENTORY`
- `RESERVATION`

```mermaid
---
config: {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
---
erDiagram
  CUSTOMER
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
  ORDER_LINE
  CUSTOMER ||--o{ CART : opens
  CART ||--|{ CART_LINE : contains
  PRODUCT ||--o{ CART_LINE : selected
  PRODUCT ||--o{ INVENTORY : stocked
  CART_LINE ||--o{ RESERVATION : holds
  INVENTORY ||--o{ RESERVATION : allocates
  PRODUCT ||--o{ ORDER_LINE : identifies
  style CUSTOMER fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  style CART fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style CART_LINE fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style PRODUCT fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style INVENTORY fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style RESERVATION fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style ORDER_LINE fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
```

## Order, lines and audit

This view holds the rows for these entities:

- `ORDER`
- `ORDER_LINE`
- `AUDIT_EVENT`

```mermaid
---
config: {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
---
erDiagram
  CUSTOMER
  ADDRESS
  PRODUCT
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
  PAYMENT
  SHIPMENT
  SHIPMENT_ITEM
  RETURN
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
  CUSTOMER ||--o{ ORDER : places
  ADDRESS ||--o{ ORDER : ships_to
  ORDER ||--|{ ORDER_LINE : contains
  PRODUCT ||--o{ ORDER_LINE : identifies
  ORDER ||--o{ PAYMENT : records
  ORDER ||--o{ SHIPMENT : dispatches
  ORDER_LINE ||--o{ SHIPMENT_ITEM : fulfils
  ORDER_LINE ||--o{ RETURN : returned
  ORDER ||--o{ AUDIT_EVENT : audits
  style CUSTOMER fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  style ADDRESS fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  style PRODUCT fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style ORDER fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  style ORDER_LINE fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  style PAYMENT fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  style SHIPMENT fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  style SHIPMENT_ITEM fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  style RETURN fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  style AUDIT_EVENT fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
```

## Payment, attempts and refunds

This view holds the rows for these entities:

- `PAYMENT`
- `PAYMENT_ATTEMPT`
- `REFUND`

```mermaid
---
config: {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
---
erDiagram
  ORDER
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
  RETURN
  ORDER ||--o{ PAYMENT : records
  PAYMENT ||--|{ PAYMENT_ATTEMPT : attempts
  PAYMENT ||--o{ REFUND : refunds
  RETURN ||--o| REFUND : settles
  style ORDER fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  style PAYMENT fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  style PAYMENT_ATTEMPT fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  style REFUND fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  style RETURN fill:#adca7b29,stroke:#adca7b,stroke-width:2px
```

## Shipment and returns

This view holds the rows for these entities:

- `SHIPMENT`
- `SHIPMENT_ITEM`
- `RETURN`

```mermaid
---
config: {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"
  }
---
erDiagram
  ORDER
  ORDER_LINE
  REFUND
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
  ORDER ||--o{ SHIPMENT : dispatches
  SHIPMENT ||--|{ SHIPMENT_ITEM : contains
  ORDER_LINE ||--o{ SHIPMENT_ITEM : fulfils
  ORDER_LINE ||--o{ RETURN : returned
  RETURN ||--o| REFUND : settles
  style ORDER fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  style ORDER_LINE fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  style REFUND fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  style SHIPMENT fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  style SHIPMENT_ITEM fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  style RETURN fill:#adca7b29,stroke:#adca7b,stroke-width:2px
```
