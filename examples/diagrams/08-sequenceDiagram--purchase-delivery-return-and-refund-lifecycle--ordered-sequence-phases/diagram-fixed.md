# Purchase delivery return and refund lifecycle

Family detector: `sequence`.

The lifecycle runs in eight phases, in this order.
The overview shows which participant families exchange messages in each phase.
Each phase then has its own detail view with every message in its original order.

## Overview of the eight phases

Each box is a participant family, and the same colours mark it in every detail view.
A two-headed arrow folds the calls and replies between two families in one phase.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
  box rgba(255, 192, 0, 0.16) Customer channel
    participant C as Buyer, Storefront, Support
  end
  box rgba(112, 220, 255, 0.16) Order services
    participant O as Orders, Inventory
  end
  box rgba(255, 178, 201, 0.16) Fulfilment and delivery
    participant F as Warehouse, Carrier
  end
  box rgba(146, 229, 111, 0.16) Payments and audit
    participant P as Payments, Ledger
  end
  C<<->>O: 1. Basket validation
  C<<->>O: 2. Inventory reservation
  O<<->>F: 2. Inventory reservation
  O<<->>P: 2. Inventory reservation
  C<<->>P: 3. Payment authorization
  O<<->>P: 3. Payment authorization
  O<<->>F: 4. Warehouse fulfilment
  F<<->>P: 4. Warehouse fulfilment
  O<<->>F: 5. Carrier dispatch
  O<<->>P: 5. Carrier dispatch
  O<<->>F: 6. Delivery confirmation
  C<<->>O: 6. Delivery confirmation
  O<<->>P: 6. Delivery confirmation
  C<<->>O: 7. Return inspection
  C<<->>F: 7. Return inspection
  F<<->>O: 7. Return inspection
  C<<->>O: 8. Refund reconciliation
  O<<->>P: 8. Refund reconciliation
```

## Phase 1: Basket validation

The buyer opens a basket and accepts the quote.
Inventory reservation follows.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
  box rgba(255, 192, 0, 0.16) Customer channel
    participant Buyer
    participant Storefront
  end
  box rgba(112, 220, 255, 0.16) Order services
    participant Orders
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

This phase follows basket validation and holds the stock.
Payment authorization follows.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
  box rgba(255, 192, 0, 0.16) Customer channel
    participant Buyer
    participant Storefront
  end
  box rgba(112, 220, 255, 0.16) Order services
    participant Orders
    participant Inventory
  end
  box rgba(255, 178, 201, 0.16) Fulfilment and delivery
    participant Warehouse
  end
  box rgba(146, 229, 111, 0.16) Payments and audit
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

This phase follows inventory reservation and confirms the order.
Warehouse fulfilment follows.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
  box rgba(255, 192, 0, 0.16) Customer channel
    participant Buyer
    participant Storefront
  end
  box rgba(112, 220, 255, 0.16) Order services
    participant Orders
    participant Inventory
  end
  box rgba(146, 229, 111, 0.16) Payments and audit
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

This phase follows payment authorization and packs the parcels.
Carrier dispatch follows.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
  box rgba(112, 220, 255, 0.16) Order services
    participant Orders
    participant Inventory
  end
  box rgba(255, 178, 201, 0.16) Fulfilment and delivery
    participant Warehouse
  end
  box rgba(146, 229, 111, 0.16) Payments and audit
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

This phase follows warehouse fulfilment and captures the payment.
Delivery confirmation follows.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
  box rgba(112, 220, 255, 0.16) Order services
    participant Orders
  end
  box rgba(255, 178, 201, 0.16) Fulfilment and delivery
    participant Warehouse
    participant Carrier
  end
  box rgba(146, 229, 111, 0.16) Payments and audit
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

This phase follows carrier dispatch and records the delivery.
Return inspection follows.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
  box rgba(255, 192, 0, 0.16) Customer channel
    participant Buyer
    participant Storefront
  end
  box rgba(112, 220, 255, 0.16) Order services
    participant Orders
  end
  box rgba(255, 178, 201, 0.16) Fulfilment and delivery
    participant Carrier
  end
  box rgba(146, 229, 111, 0.16) Payments and audit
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

This phase follows delivery confirmation and restocks the accepted items.
Refund reconciliation follows.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
  box rgba(255, 192, 0, 0.16) Customer channel
    participant Buyer
    participant Support
  end
  box rgba(112, 220, 255, 0.16) Order services
    participant Orders
    participant Inventory
  end
  box rgba(255, 178, 201, 0.16) Fulfilment and delivery
    participant Warehouse
    participant Carrier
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

This last phase follows return inspection and closes the return case.

```mermaid
---
config:
  {
    "themeVariables": {
      "dropShadow": "none",
      "nodeShadow": false,
      "useGradient": false
    },
    "look": "neo",
    "layout": "elk",
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
  }
---
sequenceDiagram
  box rgba(255, 192, 0, 0.16) Customer channel
    participant Buyer
    participant Storefront
    participant Support
  end
  box rgba(112, 220, 255, 0.16) Order services
    participant Orders
  end
  box rgba(146, 229, 111, 0.16) Payments and audit
    participant Payments
    participant Ledger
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
