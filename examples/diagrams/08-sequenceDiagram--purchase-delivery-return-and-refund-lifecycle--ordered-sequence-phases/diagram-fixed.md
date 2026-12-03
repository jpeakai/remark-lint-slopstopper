# Purchase delivery return and refund lifecycle

Family detector: `sequence`.

## Basket validation and inventory reservation

```mermaid
---
config:
  sequence:
    wrap: true
    mirrorActors: false
  themeVariables:
    actorBkg: '#faf8f9'
    actorBorder: '#898788'
    actorTextColor: '#1c1a20'
    noteBkgColor: '#e9b26a'
    noteBorderColor: '#946c2d'
    noteTextColor: '#1c1a20'
---
sequenceDiagram
  box rgba(195,175,253,0.16) Shopping
    participant Buyer
    participant Storefront
  end
  box rgba(233,178,106,0.16) Order processing
    participant Orders
    participant Inventory
  end
  box rgba(88,209,229,0.16) Fulfilment
    participant Warehouse
  end
  participant Ledger
  Note over Buyer,Orders: Basket validation
  Buyer->>Storefront: Open basket
  Storefront-->>Buyer: Basket items and totals
  Storefront->>Orders: Validate requested products
  Orders-->>Storefront: Validated basket
  Storefront->>Orders: Calculate tax and delivery
  Orders-->>Storefront: Quoted total
  Orders->>Inventory: Read stock positions
  Inventory-->>Orders: Regional stock positions
  Storefront->>Buyer: Request delivery address
  Buyer-->>Storefront: Confirmed delivery address
  Storefront->>Orders: Validate promotion code
  Orders-->>Storefront: Promotion eligibility
  Buyer->>Storefront: Accept quoted basket
  Storefront-->>Buyer: Basket acceptance recorded
  Note over Buyer,Orders: Inventory reservation
  Storefront->>Orders: Submit checkout intent
  Orders-->>Storefront: Checkout identifier
  Orders->>Inventory: Create expiring stock holds
  Inventory-->>Orders: Reservation tokens
  Inventory->>Warehouse: Check picking capacity
  Warehouse-->>Inventory: Capacity slot
  Orders->>Ledger: Record reservation intent
  Ledger-->>Orders: Audit receipt
  Orders->>Inventory: Verify reserved quantities
  Inventory-->>Orders: Quantity verification
  Orders->>Storefront: Publish reserved basket
  Storefront-->>Orders: Reserved basket acknowledged
  Storefront->>Buyer: Present reserved total
  Buyer-->>Storefront: Payment choice
```

## Payment authorization and warehouse fulfilment

```mermaid
---
config:
  sequence:
    wrap: true
    mirrorActors: false
  themeVariables:
    actorBkg: '#faf8f9'
    actorBorder: '#898788'
    actorTextColor: '#1c1a20'
    noteBkgColor: '#e9b26a'
    noteBorderColor: '#946c2d'
    noteTextColor: '#1c1a20'
---
sequenceDiagram
  box rgba(195,175,253,0.16) Shopping
    participant Buyer
    participant Storefront
  end
  box rgba(233,178,106,0.16) Order processing
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(88,209,229,0.16) Fulfilment
    participant Warehouse
  end
  participant Ledger
  Note over Buyer,Orders: Payment authorization
  Storefront->>Payments: Tokenize selected payment
  Payments-->>Storefront: Payment token
  Orders->>Payments: Authorize confirmed amount
  Payments-->>Orders: Authorization reference
  Payments->>Ledger: Record provider response
  Ledger-->>Payments: Authorization audit receipt
  Orders->>Payments: Confirm authorization status
  Payments-->>Orders: Authorized status
  Orders->>Inventory: Attach authorization reference
  Inventory-->>Orders: Reservation linkage
  Orders->>Ledger: Record order confirmation
  Ledger-->>Orders: Confirmation audit receipt
  Storefront->>Buyer: Display confirmed order
  Buyer-->>Storefront: Confirmation acknowledged
  Note over Buyer,Orders: Warehouse fulfilment
  Orders->>Warehouse: Release picking request
  Warehouse-->>Orders: Picking batch identifier
  Warehouse->>Inventory: Read reserved locations
  Inventory-->>Warehouse: Picking locations
  Warehouse->>Inventory: Confirm picked quantities
  Inventory-->>Warehouse: Pick reconciliation
  Warehouse->>Orders: Report substitution check
  Orders-->>Warehouse: Substitution decision
  Warehouse->>Inventory: Consume confirmed reservation
  Inventory-->>Warehouse: Stock movement receipt
  Warehouse->>Ledger: Record packing evidence
  Ledger-->>Warehouse: Packing audit receipt
  Warehouse->>Orders: Report packed parcels
  Orders-->>Warehouse: Shipment request
```

## Carrier dispatch and delivery confirmation

```mermaid
---
config:
  sequence:
    wrap: true
    mirrorActors: false
  themeVariables:
    actorBkg: '#faf8f9'
    actorBorder: '#898788'
    actorTextColor: '#1c1a20'
    noteBkgColor: '#e9b26a'
    noteBorderColor: '#946c2d'
    noteTextColor: '#1c1a20'
---
sequenceDiagram
  box rgba(195,175,253,0.16) Shopping
    participant Buyer
    participant Storefront
  end
  box rgba(233,178,106,0.16) Order processing
    participant Orders
    participant Payments
  end
  box rgba(88,209,229,0.16) Fulfilment
    participant Warehouse
    participant Carrier
  end
  participant Ledger
  Note over Buyer,Orders: Carrier dispatch
  Orders->>Carrier: Quote selected service
  Carrier-->>Orders: Carrier quote
  Orders->>Carrier: Book packed parcels
  Carrier-->>Orders: Tracking identifiers
  Carrier->>Warehouse: Issue printable labels
  Warehouse-->>Carrier: Label application confirmation
  Warehouse->>Carrier: Confirm collection readiness
  Carrier-->>Warehouse: Collection booking
  Carrier->>Orders: Report parcel collection
  Orders-->>Carrier: Collection acknowledged
  Orders->>Payments: Capture authorized amount
  Payments-->>Orders: Capture reference
  Orders->>Ledger: Record dispatch and capture
  Ledger-->>Orders: Dispatch audit receipt
  Note over Buyer,Orders: Delivery confirmation
  Orders->>Carrier: Read tracking progress
  Carrier-->>Orders: In-transit scan
  Storefront->>Orders: Read buyer order status
  Orders-->>Storefront: Tracking summary
  Buyer->>Storefront: Open shipment tracker
  Storefront-->>Buyer: Shipment tracker displayed
  Carrier->>Orders: Report delivery attempt
  Orders-->>Carrier: Attempt acknowledged
  Carrier->>Orders: Report delivered parcel
  Orders-->>Carrier: Delivery acknowledged
  Orders->>Ledger: Record delivery evidence
  Ledger-->>Orders: Delivery audit receipt
  Storefront->>Buyer: Present delivery confirmation
  Buyer-->>Storefront: Delivery confirmation acknowledged
```

## Return inspection and refund reconciliation

```mermaid
---
config:
  sequence:
    wrap: true
    mirrorActors: false
  themeVariables:
    actorBkg: '#faf8f9'
    actorBorder: '#898788'
    actorTextColor: '#1c1a20'
    noteBkgColor: '#e9b26a'
    noteBorderColor: '#946c2d'
    noteTextColor: '#1c1a20'
---
sequenceDiagram
  box rgba(195,175,253,0.16) Shopping
    participant Buyer
    participant Storefront
  end
  box rgba(233,178,106,0.16) Order processing
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(88,209,229,0.16) Fulfilment
    participant Warehouse
    participant Carrier
  end
  participant Ledger
  participant Support
  Note over Buyer,Orders: Return inspection
  Buyer->>Support: Request damaged-item return
  Support-->>Buyer: Return case identifier
  Support->>Orders: Check return eligibility
  Orders-->>Support: Eligible order lines
  Support->>Carrier: Book return collection
  Carrier-->>Support: Return tracking identifier
  Carrier->>Warehouse: Deliver returned parcel
  Warehouse-->>Carrier: Return receipt
  Warehouse->>Orders: Report item inspection
  Orders-->>Warehouse: Inspection decision
  Warehouse->>Inventory: Restock accepted quantities
  Inventory-->>Warehouse: Restock movement receipt
  Support->>Buyer: Confirm accepted return
  Buyer-->>Support: Return acceptance acknowledged
  Note over Buyer,Orders: Refund reconciliation
  Support->>Orders: Approve inspected refund
  Orders-->>Support: Refund request identifier
  Orders->>Payments: Refund original captured payment
  Payments-->>Orders: Provider refund reference
  Payments->>Ledger: Record refund provider response
  Ledger-->>Payments: Refund audit receipt
  Orders->>Payments: Verify refund settlement
  Payments-->>Orders: Settled refund status
  Orders->>Ledger: Close refund reconciliation
  Ledger-->>Orders: Reconciliation receipt
  Storefront->>Buyer: Present refund confirmation
  Buyer-->>Storefront: Refund confirmation acknowledged
  Support->>Orders: Close return case
  Orders-->>Support: Closed return status
```
