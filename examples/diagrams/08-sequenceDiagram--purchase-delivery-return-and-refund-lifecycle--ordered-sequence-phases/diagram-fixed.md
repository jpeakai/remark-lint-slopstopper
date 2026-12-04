# Purchase delivery return and refund lifecycle

Family detector: `sequence`.

The lifecycle runs in eight phases, from basket validation to refund reconciliation.
An overview shows how the participant groups hand work to each other, then one sequence per phase keeps every message in its original order.
Each phase view is titled with the phase's name.

The participants fall into five groups, and each group keeps its tint in every view:

- Customer: Buyer.
- Commerce: Storefront and Orders.
- Fulfilment: Inventory, Warehouse and Carrier.
- Finance: Payments and Ledger.
- Customer care: Support.

## Lifecycle overview

Each group is folded into one participant.
An arrow stands for one or more requests between two groups during the named phase, each answered by a reply in the phase view.
Messages that stay inside one group appear only in the phase views.

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
sequenceDiagram
  title Lifecycle overview
  box rgba(255, 192, 0, 0.16) Customer
    participant C as Buyer
  end
  box rgba(112, 220, 255, 0.16) Commerce
    participant M as Storefront and Orders
  end
  box rgba(255, 178, 201, 0.16) Fulfilment
    participant F as Inventory, Warehouse and Carrier
  end
  box rgba(146, 229, 111, 0.16) Finance
    participant P as Payments and Ledger
  end
  box rgba(187, 200, 255, 0.16) Customer care
    participant S as Support
  end
  C->>M: Basket validation
  M->>F: Basket validation
  M->>C: Basket validation
  M->>F: Inventory reservation
  M->>P: Inventory reservation
  M->>C: Inventory reservation
  M->>P: Payment authorization
  M->>F: Payment authorization
  M->>C: Payment authorization
  M->>F: Warehouse fulfilment
  F->>M: Warehouse fulfilment
  F->>P: Warehouse fulfilment
  M->>F: Carrier dispatch
  F->>M: Carrier dispatch
  M->>P: Carrier dispatch
  M->>F: Delivery confirmation
  C->>M: Delivery confirmation
  F->>M: Delivery confirmation
  M->>P: Delivery confirmation
  M->>C: Delivery confirmation
  C->>S: Return inspection
  S->>M: Return inspection
  S->>F: Return inspection
  F->>M: Return inspection
  S->>C: Return inspection
  S->>M: Refund reconciliation
  M->>P: Refund reconciliation
  M->>C: Refund reconciliation
```

## Phase 1: Basket validation

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
sequenceDiagram
  title Basket validation
  box rgba(255, 192, 0, 0.16) Customer
    participant Buyer
  end
  box rgba(112, 220, 255, 0.16) Commerce
    participant Storefront
    participant Orders
  end
  box rgba(255, 178, 201, 0.16) Fulfilment
    participant Inventory
  end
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
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
sequenceDiagram
  title Inventory reservation
  box rgba(255, 192, 0, 0.16) Customer
    participant Buyer
  end
  box rgba(112, 220, 255, 0.16) Commerce
    participant Storefront
    participant Orders
  end
  box rgba(255, 178, 201, 0.16) Fulfilment
    participant Inventory
    participant Warehouse
  end
  box rgba(146, 229, 111, 0.16) Finance
    participant Ledger
  end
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
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
sequenceDiagram
  title Payment authorization
  box rgba(255, 192, 0, 0.16) Customer
    participant Buyer
  end
  box rgba(112, 220, 255, 0.16) Commerce
    participant Storefront
    participant Orders
  end
  box rgba(255, 178, 201, 0.16) Fulfilment
    participant Inventory
  end
  box rgba(146, 229, 111, 0.16) Finance
    participant Payments
    participant Ledger
  end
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
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
sequenceDiagram
  title Warehouse fulfilment
  box rgba(112, 220, 255, 0.16) Commerce
    participant Orders
  end
  box rgba(255, 178, 201, 0.16) Fulfilment
    participant Inventory
    participant Warehouse
  end
  box rgba(146, 229, 111, 0.16) Finance
    participant Ledger
  end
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
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
sequenceDiagram
  title Carrier dispatch
  box rgba(112, 220, 255, 0.16) Commerce
    participant Orders
  end
  box rgba(255, 178, 201, 0.16) Fulfilment
    participant Warehouse
    participant Carrier
  end
  box rgba(146, 229, 111, 0.16) Finance
    participant Payments
    participant Ledger
  end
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
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
sequenceDiagram
  title Delivery confirmation
  box rgba(255, 192, 0, 0.16) Customer
    participant Buyer
  end
  box rgba(112, 220, 255, 0.16) Commerce
    participant Storefront
    participant Orders
  end
  box rgba(255, 178, 201, 0.16) Fulfilment
    participant Carrier
  end
  box rgba(146, 229, 111, 0.16) Finance
    participant Ledger
  end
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
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
sequenceDiagram
  title Return inspection
  box rgba(255, 192, 0, 0.16) Customer
    participant Buyer
  end
  box rgba(112, 220, 255, 0.16) Commerce
    participant Orders
  end
  box rgba(255, 178, 201, 0.16) Fulfilment
    participant Inventory
    participant Warehouse
    participant Carrier
  end
  box rgba(187, 200, 255, 0.16) Customer care
    participant Support
  end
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
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Outfit", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif'
---
sequenceDiagram
  title Refund reconciliation
  box rgba(255, 192, 0, 0.16) Customer
    participant Buyer
  end
  box rgba(112, 220, 255, 0.16) Commerce
    participant Storefront
    participant Orders
  end
  box rgba(146, 229, 111, 0.16) Finance
    participant Payments
    participant Ledger
  end
  box rgba(187, 200, 255, 0.16) Customer care
    participant Support
  end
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
