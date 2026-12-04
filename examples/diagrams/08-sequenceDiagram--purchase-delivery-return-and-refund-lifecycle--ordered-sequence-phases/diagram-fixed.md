# Purchase delivery return and refund lifecycle

Family detector: `sequence`.

The lifecycle reads as eight ordered phases.
The overview names each phase and its participants in order, and each phase view keeps its messages in their original order.
Boxes group participants by role in every view:

- Customer touchpoints and customer support share one hue.
- Commerce services hold orders, inventory and payments.
- Physical fulfilment holds the warehouse and the carrier.
- Audit records hold the ledger.

## Phase overview

```mermaid
---
config:
  themeVariables:
    actorBkg: '#f3f3f3'
    actorBorder: '#878787'
    actorTextColor: '#1a1818'
    noteBkgColor: '#ebebeb'
    noteBorderColor: '#878787'
    noteTextColor: '#1a1818'
---
sequenceDiagram
  box rgba(112,220,255,0.16) Customer touchpoints
    participant Buyer
    participant Storefront
  end
  box rgba(187,200,255,0.16) Commerce services
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(146,229,111,0.16) Physical fulfilment
    participant Warehouse
    participant Carrier
  end
  box rgba(255,192,0,0.16) Audit records
    participant Ledger
  end
  box rgba(112,220,255,0.16) Customer support
    participant Support
  end
  Note over Buyer,Inventory: 1. Basket validation<br/>Buyer, Storefront, Orders, Inventory
  Note over Buyer,Ledger: 2. Inventory reservation<br/>Buyer, Storefront, Orders, Inventory, Warehouse, Ledger
  Note over Buyer,Ledger: 3. Payment authorization<br/>Buyer, Storefront, Orders, Inventory, Payments, Ledger
  Note over Orders,Ledger: 4. Warehouse fulfilment<br/>Orders, Inventory, Warehouse, Ledger
  Note over Orders,Ledger: 5. Carrier dispatch<br/>Orders, Payments, Warehouse, Carrier, Ledger
  Note over Buyer,Ledger: 6. Delivery confirmation<br/>Buyer, Storefront, Orders, Carrier, Ledger
  Note over Buyer,Support: 7. Return inspection<br/>Buyer, Orders, Inventory, Warehouse, Carrier, Support
  Note over Buyer,Support: 8. Refund reconciliation<br/>Buyer, Storefront, Orders, Payments, Ledger, Support
```

## Phase 1: basket validation

```mermaid
---
config:
  themeVariables:
    actorBkg: '#f3f3f3'
    actorBorder: '#878787'
    actorTextColor: '#1a1818'
    noteBkgColor: '#ebebeb'
    noteBorderColor: '#878787'
    noteTextColor: '#1a1818'
---
sequenceDiagram
  box rgba(112,220,255,0.16) Customer touchpoints
    participant Buyer
    participant Storefront
  end
  box rgba(187,200,255,0.16) Commerce services
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(146,229,111,0.16) Physical fulfilment
    participant Warehouse
    participant Carrier
  end
  box rgba(255,192,0,0.16) Audit records
    participant Ledger
  end
  box rgba(112,220,255,0.16) Customer support
    participant Support
  end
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
```

## Phase 2: inventory reservation

```mermaid
---
config:
  themeVariables:
    actorBkg: '#f3f3f3'
    actorBorder: '#878787'
    actorTextColor: '#1a1818'
    noteBkgColor: '#ebebeb'
    noteBorderColor: '#878787'
    noteTextColor: '#1a1818'
---
sequenceDiagram
  box rgba(112,220,255,0.16) Customer touchpoints
    participant Buyer
    participant Storefront
  end
  box rgba(187,200,255,0.16) Commerce services
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(146,229,111,0.16) Physical fulfilment
    participant Warehouse
    participant Carrier
  end
  box rgba(255,192,0,0.16) Audit records
    participant Ledger
  end
  box rgba(112,220,255,0.16) Customer support
    participant Support
  end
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

## Phase 3: payment authorization

```mermaid
---
config:
  themeVariables:
    actorBkg: '#f3f3f3'
    actorBorder: '#878787'
    actorTextColor: '#1a1818'
    noteBkgColor: '#ebebeb'
    noteBorderColor: '#878787'
    noteTextColor: '#1a1818'
---
sequenceDiagram
  box rgba(112,220,255,0.16) Customer touchpoints
    participant Buyer
    participant Storefront
  end
  box rgba(187,200,255,0.16) Commerce services
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(146,229,111,0.16) Physical fulfilment
    participant Warehouse
    participant Carrier
  end
  box rgba(255,192,0,0.16) Audit records
    participant Ledger
  end
  box rgba(112,220,255,0.16) Customer support
    participant Support
  end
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
```

## Phase 4: warehouse fulfilment

```mermaid
---
config:
  themeVariables:
    actorBkg: '#f3f3f3'
    actorBorder: '#878787'
    actorTextColor: '#1a1818'
    noteBkgColor: '#ebebeb'
    noteBorderColor: '#878787'
    noteTextColor: '#1a1818'
---
sequenceDiagram
  box rgba(112,220,255,0.16) Customer touchpoints
    participant Buyer
    participant Storefront
  end
  box rgba(187,200,255,0.16) Commerce services
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(146,229,111,0.16) Physical fulfilment
    participant Warehouse
    participant Carrier
  end
  box rgba(255,192,0,0.16) Audit records
    participant Ledger
  end
  box rgba(112,220,255,0.16) Customer support
    participant Support
  end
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

## Phase 5: carrier dispatch

```mermaid
---
config:
  themeVariables:
    actorBkg: '#f3f3f3'
    actorBorder: '#878787'
    actorTextColor: '#1a1818'
    noteBkgColor: '#ebebeb'
    noteBorderColor: '#878787'
    noteTextColor: '#1a1818'
---
sequenceDiagram
  box rgba(112,220,255,0.16) Customer touchpoints
    participant Buyer
    participant Storefront
  end
  box rgba(187,200,255,0.16) Commerce services
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(146,229,111,0.16) Physical fulfilment
    participant Warehouse
    participant Carrier
  end
  box rgba(255,192,0,0.16) Audit records
    participant Ledger
  end
  box rgba(112,220,255,0.16) Customer support
    participant Support
  end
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
```

## Phase 6: delivery confirmation

```mermaid
---
config:
  themeVariables:
    actorBkg: '#f3f3f3'
    actorBorder: '#878787'
    actorTextColor: '#1a1818'
    noteBkgColor: '#ebebeb'
    noteBorderColor: '#878787'
    noteTextColor: '#1a1818'
---
sequenceDiagram
  box rgba(112,220,255,0.16) Customer touchpoints
    participant Buyer
    participant Storefront
  end
  box rgba(187,200,255,0.16) Commerce services
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(146,229,111,0.16) Physical fulfilment
    participant Warehouse
    participant Carrier
  end
  box rgba(255,192,0,0.16) Audit records
    participant Ledger
  end
  box rgba(112,220,255,0.16) Customer support
    participant Support
  end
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

## Phase 7: return inspection

```mermaid
---
config:
  themeVariables:
    actorBkg: '#f3f3f3'
    actorBorder: '#878787'
    actorTextColor: '#1a1818'
    noteBkgColor: '#ebebeb'
    noteBorderColor: '#878787'
    noteTextColor: '#1a1818'
---
sequenceDiagram
  box rgba(112,220,255,0.16) Customer touchpoints
    participant Buyer
    participant Storefront
  end
  box rgba(187,200,255,0.16) Commerce services
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(146,229,111,0.16) Physical fulfilment
    participant Warehouse
    participant Carrier
  end
  box rgba(255,192,0,0.16) Audit records
    participant Ledger
  end
  box rgba(112,220,255,0.16) Customer support
    participant Support
  end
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
```

## Phase 8: refund reconciliation

```mermaid
---
config:
  themeVariables:
    actorBkg: '#f3f3f3'
    actorBorder: '#878787'
    actorTextColor: '#1a1818'
    noteBkgColor: '#ebebeb'
    noteBorderColor: '#878787'
    noteTextColor: '#1a1818'
---
sequenceDiagram
  box rgba(112,220,255,0.16) Customer touchpoints
    participant Buyer
    participant Storefront
  end
  box rgba(187,200,255,0.16) Commerce services
    participant Orders
    participant Inventory
    participant Payments
  end
  box rgba(146,229,111,0.16) Physical fulfilment
    participant Warehouse
    participant Carrier
  end
  box rgba(255,192,0,0.16) Audit records
    participant Ledger
  end
  box rgba(112,220,255,0.16) Customer support
    participant Support
  end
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
