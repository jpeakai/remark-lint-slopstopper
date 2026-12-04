# Checkout ledger storage detail

Family detector: `er`.

The ledger splits into four groups: customers, carts and stock, orders and fulfilment, and payments with returns.
Each group keeps one colour in every view.

## Overview of all entities and relationships

The overview keeps all 16 entities and all 20 relationships with their cardinalities, without attribute rows.

```mermaid
---
config: {"theme":"base","htmlLabels":false,"er":{"minEntityWidth":220},"themeVariables":{"background":"#ffffff","primaryTextColor":"#1a1818","textColor":"#1a1818","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","rowOdd":"#ffffff","rowEven":"#f3f3f3","primaryBorderColor":"#878787","lineColor":"#878787","edgeLabelBackground":"#ffffff","erEdgeLabelBackground":"#ffffff","relationLabelBackground":"#ffffff","relationLabelColor":"#1a1818"}}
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
  SHIPMENT
  SHIPMENT_ITEM
  AUDIT_EVENT
  PAYMENT
  PAYMENT_ATTEMPT
  REFUND
  RETURN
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
  style CUSTOMER fill:#fff5d6,stroke:#9b7800,stroke-width:2px,color:#1a1818
  style ADDRESS fill:#fff5d6,stroke:#9b7800,stroke-width:2px,color:#1a1818
  style CART fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  style CART_LINE fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  style PRODUCT fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  style INVENTORY fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  style RESERVATION fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  style ORDER fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818
  style ORDER_LINE fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818
  style SHIPMENT fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818
  style SHIPMENT_ITEM fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818
  style AUDIT_EVENT fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818
  style PAYMENT fill:#edfbe8,stroke:#459238,stroke-width:2px,color:#1a1818
  style PAYMENT_ATTEMPT fill:#edfbe8,stroke:#459238,stroke-width:2px,color:#1a1818
  style REFUND fill:#edfbe8,stroke:#459238,stroke-width:2px,color:#1a1818
  style RETURN fill:#edfbe8,stroke:#459238,stroke-width:2px,color:#1a1818
```

## Customers and addresses

Dashed entities without rows are stubs; each one's attributes appear under its own group's heading.

```mermaid
---
config: {"theme":"base","htmlLabels":false,"er":{"minEntityWidth":220},"themeVariables":{"background":"#ffffff","primaryTextColor":"#1a1818","textColor":"#1a1818","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","rowOdd":"#ffffff","rowEven":"#f3f3f3","primaryBorderColor":"#878787","lineColor":"#878787","edgeLabelBackground":"#ffffff","erEdgeLabelBackground":"#ffffff","relationLabelBackground":"#ffffff","relationLabelColor":"#1a1818"}}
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
  style CUSTOMER fill:#fff5d6,stroke:#9b7800,stroke-width:2px,color:#1a1818
  style ADDRESS fill:#fff5d6,stroke:#9b7800,stroke-width:2px,color:#1a1818
  style CART fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818,stroke-dasharray:4
  style ORDER fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818,stroke-dasharray:4
```

## Carts, products and stock

Dashed entities without rows are stubs; each one's attributes appear under its own group's heading.

```mermaid
---
config: {"theme":"base","htmlLabels":false,"er":{"minEntityWidth":220},"themeVariables":{"background":"#ffffff","primaryTextColor":"#1a1818","textColor":"#1a1818","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","rowOdd":"#ffffff","rowEven":"#f3f3f3","primaryBorderColor":"#878787","lineColor":"#878787","edgeLabelBackground":"#ffffff","erEdgeLabelBackground":"#ffffff","relationLabelBackground":"#ffffff","relationLabelColor":"#1a1818"}}
---
erDiagram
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
  CUSTOMER
  ORDER_LINE
  CUSTOMER ||--o{ CART : opens
  CART ||--|{ CART_LINE : contains
  PRODUCT ||--o{ CART_LINE : selected
  PRODUCT ||--o{ INVENTORY : stocked
  CART_LINE ||--o{ RESERVATION : holds
  INVENTORY ||--o{ RESERVATION : allocates
  PRODUCT ||--o{ ORDER_LINE : identifies
  style CART fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  style CART_LINE fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  style PRODUCT fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  style INVENTORY fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  style RESERVATION fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  style CUSTOMER fill:#fff5d6,stroke:#9b7800,stroke-width:2px,color:#1a1818,stroke-dasharray:4
  style ORDER_LINE fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818,stroke-dasharray:4
```

## Orders, shipments and audit

Dashed entities without rows are stubs; each one's attributes appear under its own group's heading.

```mermaid
---
config: {"theme":"base","htmlLabels":false,"er":{"minEntityWidth":220},"themeVariables":{"background":"#ffffff","primaryTextColor":"#1a1818","textColor":"#1a1818","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","rowOdd":"#ffffff","rowEven":"#f3f3f3","primaryBorderColor":"#878787","lineColor":"#878787","edgeLabelBackground":"#ffffff","erEdgeLabelBackground":"#ffffff","relationLabelBackground":"#ffffff","relationLabelColor":"#1a1818"}}
---
erDiagram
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
  CUSTOMER
  ADDRESS
  PRODUCT
  PAYMENT
  RETURN
  CUSTOMER ||--o{ ORDER : places
  ADDRESS ||--o{ ORDER : ships_to
  ORDER ||--|{ ORDER_LINE : contains
  PRODUCT ||--o{ ORDER_LINE : identifies
  ORDER ||--o{ PAYMENT : records
  ORDER ||--o{ SHIPMENT : dispatches
  SHIPMENT ||--|{ SHIPMENT_ITEM : contains
  ORDER_LINE ||--o{ SHIPMENT_ITEM : fulfils
  ORDER_LINE ||--o{ RETURN : returned
  ORDER ||--o{ AUDIT_EVENT : audits
  style ORDER fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818
  style ORDER_LINE fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818
  style SHIPMENT fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818
  style SHIPMENT_ITEM fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818
  style AUDIT_EVENT fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818
  style CUSTOMER fill:#fff5d6,stroke:#9b7800,stroke-width:2px,color:#1a1818,stroke-dasharray:4
  style ADDRESS fill:#fff5d6,stroke:#9b7800,stroke-width:2px,color:#1a1818,stroke-dasharray:4
  style PRODUCT fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,color:#1a1818,stroke-dasharray:4
  style PAYMENT fill:#edfbe8,stroke:#459238,stroke-width:2px,color:#1a1818,stroke-dasharray:4
  style RETURN fill:#edfbe8,stroke:#459238,stroke-width:2px,color:#1a1818,stroke-dasharray:4
```

## Payments, refunds and returns

Dashed entities without rows are stubs; each one's attributes appear under its own group's heading.

```mermaid
---
config: {"theme":"base","htmlLabels":false,"er":{"minEntityWidth":220},"themeVariables":{"background":"#ffffff","primaryTextColor":"#1a1818","textColor":"#1a1818","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","rowOdd":"#ffffff","rowEven":"#f3f3f3","primaryBorderColor":"#878787","lineColor":"#878787","edgeLabelBackground":"#ffffff","erEdgeLabelBackground":"#ffffff","relationLabelBackground":"#ffffff","relationLabelColor":"#1a1818"}}
---
erDiagram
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
  ORDER
  ORDER_LINE
  ORDER ||--o{ PAYMENT : records
  PAYMENT ||--|{ PAYMENT_ATTEMPT : attempts
  PAYMENT ||--o{ REFUND : refunds
  ORDER_LINE ||--o{ RETURN : returned
  RETURN ||--o| REFUND : settles
  style PAYMENT fill:#edfbe8,stroke:#459238,stroke-width:2px,color:#1a1818
  style PAYMENT_ATTEMPT fill:#edfbe8,stroke:#459238,stroke-width:2px,color:#1a1818
  style REFUND fill:#edfbe8,stroke:#459238,stroke-width:2px,color:#1a1818
  style RETURN fill:#edfbe8,stroke:#459238,stroke-width:2px,color:#1a1818
  style ORDER fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818,stroke-dasharray:4
  style ORDER_LINE fill:#fff3f6,stroke:#a66979,stroke-width:2px,color:#1a1818,stroke-dasharray:4
```
