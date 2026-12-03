# Purchase delivery return and refund lifecycle

Family detector: `sequence`.

The lifecycle runs through eight ordered phases.
The overview folds each participant family into one lifeline and shows how the phases hand off.
Each phase view below keeps every message of that phase in its original order.
Read the phase views top to bottom to recover the whole sequence.

Participant families keep the same box color in every view:

- **Customer touchpoints** (amber): Buyer, Storefront and Support.
- **Order services** (cyan): Orders, Inventory and Payments.
- **Fulfilment partners** (green): Warehouse and Carrier.
- **Audit records** (pink): Ledger.

## Overview of the eight phases

```mermaid
---
config:
  themeVariables:
    noteBkgColor: '#bbc8ff'
    noteTextColor: '#1a1818'
    noteBorderColor: '#5d6183'
---
sequenceDiagram
  box rgba(255, 192, 0, 0.18) Customer touchpoints
    actor C as Buyer, Storefront, Support
  end
  box rgba(112, 220, 255, 0.18) Order services
    participant O@{ "type": "control" } as Orders, Inventory, Payments
  end
  box rgba(146, 229, 111, 0.18) Fulfilment partners
    participant F as Warehouse, Carrier
  end
  box rgba(255, 167, 254, 0.18) Audit records
    participant A@{ "type": "database" } as Ledger
  end
  Note over C,O: 1. Basket validation
  C->>O: Validate basket, tax and promotion
  O-->>C: Quoted total accepted
  Note over C,A: 2. Inventory reservation
  O->>F: Check picking capacity for holds
  O->>A: Record reservation intent and receipt
  O-->>C: Reserved total and payment choice
  Note over C,A: 3. Payment authorization
  O->>A: Record authorization and confirmation
  O-->>C: Confirmed order displayed
  Note over O,A: 4. Warehouse fulfilment
  F->>O: Pick, pack and report parcels
  F->>A: Record packing evidence
  Note over O,A: 5. Carrier dispatch
  O->>F: Book carrier and collection
  O->>A: Record dispatch and capture
  Note over C,A: 6. Delivery confirmation
  F->>O: Report tracking and delivery
  O-->>C: Delivery confirmation presented
  Note over C,F: 7. Return inspection
  C->>F: Book and deliver returned parcel
  F->>O: Report inspection and restock
  Note over C,A: 8. Refund reconciliation
  O->>A: Record refund and reconciliation
  O-->>C: Refund confirmed and case closed
```

## Phase 1: Basket validation

```mermaid
---
config:
  themeVariables:
    noteBkgColor: '#bbc8ff'
    noteTextColor: '#1a1818'
    noteBorderColor: '#5d6183'
---
sequenceDiagram
  box rgba(255, 192, 0, 0.18) Customer touchpoints
    actor Buyer
    participant Storefront@{ "type": "boundary" }
  end
  box rgba(112, 220, 255, 0.18) Order services
    participant Orders@{ "type": "control" }
    participant Inventory@{ "type": "database" }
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

## Phase 2: Inventory reservation

```mermaid
---
config:
  themeVariables:
    noteBkgColor: '#bbc8ff'
    noteTextColor: '#1a1818'
    noteBorderColor: '#5d6183'
---
sequenceDiagram
  box rgba(255, 192, 0, 0.18) Customer touchpoints
    actor Buyer
    participant Storefront@{ "type": "boundary" }
  end
  box rgba(112, 220, 255, 0.18) Order services
    participant Orders@{ "type": "control" }
    participant Inventory@{ "type": "database" }
  end
  box rgba(146, 229, 111, 0.18) Fulfilment partners
    participant Warehouse
  end
  box rgba(255, 167, 254, 0.18) Audit records
    participant Ledger@{ "type": "database" }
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

## Phase 3: Payment authorization

```mermaid
---
config:
  themeVariables:
    noteBkgColor: '#bbc8ff'
    noteTextColor: '#1a1818'
    noteBorderColor: '#5d6183'
---
sequenceDiagram
  box rgba(255, 192, 0, 0.18) Customer touchpoints
    actor Buyer
    participant Storefront@{ "type": "boundary" }
  end
  box rgba(112, 220, 255, 0.18) Order services
    participant Orders@{ "type": "control" }
    participant Inventory@{ "type": "database" }
    participant Payments@{ "type": "control" }
  end
  box rgba(255, 167, 254, 0.18) Audit records
    participant Ledger@{ "type": "database" }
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

## Phase 4: Warehouse fulfilment

```mermaid
---
config:
  themeVariables:
    noteBkgColor: '#bbc8ff'
    noteTextColor: '#1a1818'
    noteBorderColor: '#5d6183'
---
sequenceDiagram
  box rgba(255, 192, 0, 0.18) Customer touchpoints
    actor Buyer
  end
  box rgba(112, 220, 255, 0.18) Order services
    participant Orders@{ "type": "control" }
    participant Inventory@{ "type": "database" }
  end
  box rgba(146, 229, 111, 0.18) Fulfilment partners
    participant Warehouse
  end
  box rgba(255, 167, 254, 0.18) Audit records
    participant Ledger@{ "type": "database" }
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

## Phase 5: Carrier dispatch

```mermaid
---
config:
  themeVariables:
    noteBkgColor: '#bbc8ff'
    noteTextColor: '#1a1818'
    noteBorderColor: '#5d6183'
---
sequenceDiagram
  box rgba(255, 192, 0, 0.18) Customer touchpoints
    actor Buyer
  end
  box rgba(112, 220, 255, 0.18) Order services
    participant Orders@{ "type": "control" }
    participant Payments@{ "type": "control" }
  end
  box rgba(146, 229, 111, 0.18) Fulfilment partners
    participant Warehouse
    participant Carrier
  end
  box rgba(255, 167, 254, 0.18) Audit records
    participant Ledger@{ "type": "database" }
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

## Phase 6: Delivery confirmation

```mermaid
---
config:
  themeVariables:
    noteBkgColor: '#bbc8ff'
    noteTextColor: '#1a1818'
    noteBorderColor: '#5d6183'
---
sequenceDiagram
  box rgba(255, 192, 0, 0.18) Customer touchpoints
    actor Buyer
    participant Storefront@{ "type": "boundary" }
  end
  box rgba(112, 220, 255, 0.18) Order services
    participant Orders@{ "type": "control" }
  end
  box rgba(146, 229, 111, 0.18) Fulfilment partners
    participant Carrier
  end
  box rgba(255, 167, 254, 0.18) Audit records
    participant Ledger@{ "type": "database" }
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

## Phase 7: Return inspection

```mermaid
---
config:
  themeVariables:
    noteBkgColor: '#bbc8ff'
    noteTextColor: '#1a1818'
    noteBorderColor: '#5d6183'
---
sequenceDiagram
  box rgba(255, 192, 0, 0.18) Customer touchpoints
    actor Buyer
    participant Support@{ "type": "boundary" }
  end
  box rgba(112, 220, 255, 0.18) Order services
    participant Orders@{ "type": "control" }
    participant Inventory@{ "type": "database" }
  end
  box rgba(146, 229, 111, 0.18) Fulfilment partners
    participant Warehouse
    participant Carrier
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

## Phase 8: Refund reconciliation

```mermaid
---
config:
  themeVariables:
    noteBkgColor: '#bbc8ff'
    noteTextColor: '#1a1818'
    noteBorderColor: '#5d6183'
---
sequenceDiagram
  box rgba(255, 192, 0, 0.18) Customer touchpoints
    actor Buyer
    participant Storefront@{ "type": "boundary" }
    participant Support@{ "type": "boundary" }
  end
  box rgba(112, 220, 255, 0.18) Order services
    participant Orders@{ "type": "control" }
    participant Payments@{ "type": "control" }
  end
  box rgba(255, 167, 254, 0.18) Audit records
    participant Ledger@{ "type": "database" }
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
