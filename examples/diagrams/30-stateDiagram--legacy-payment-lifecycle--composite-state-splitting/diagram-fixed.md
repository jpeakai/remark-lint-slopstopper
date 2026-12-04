# Legacy payment lifecycle

Family detector: `stateDiagram`.

The lifecycle is split into one overview and one detail per composite state.
Each phase keeps one hue in every view.
Dashed outlines mark boundary stubs: states outside the composite that its transitions enter or leave.

## Overview: payment phases

Each composite state is folded to a single state, and every transition between phases is kept.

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
stateDiagram
  [*] --> Created
  Created --> Authorization : submit to bank
  Created --> Abandoned : buyer leaves checkout
  Authorization --> Authorized : approval recorded
  Authorization --> Declined : decline recorded
  Authorized --> Voided : customer cancels
  Authorized --> Expired : hold lapses after 7 days
  Authorized --> Capture : fulfilment starts
  Capture --> Settlement : batch closes
  Settlement --> Settled : funds reconciled
  Settled --> Dispute : chargeback received
  Settled --> Refund : return accepted
  Dispute --> Closed : case resolved
  Refund --> Closed : refund complete
  Declined --> [*]
  Abandoned --> [*]
  Voided --> [*]
  Expired --> [*]
  Closed --> [*]

  classDef checkout fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef authorization fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef capture fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef settlement fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  classDef dispute fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  classDef refund fill:#ffb98f29,stroke:#ffb98f,stroke-width:2px
  classDef closure fill:#00e9e029,stroke:#00e9e0,stroke-width:2px
  class Created,Abandoned checkout
  class Authorization,Authorized,Declined,Voided,Expired authorization
  class Capture capture
  class Settlement,Settled settlement
  class Dispute dispute
  class Refund refund
  class Closed closure
```

## Detail: Authorization

Risk screening, the optional 3-D Secure challenge and the bank request.
A soft decline can retry within 24 hours.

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
stateDiagram
  Created --> Authorization : submit to bank

  state Authorization {
    [*] --> RiskScreening
    RiskScreening --> ThreeDSChallenge : step-up required
    RiskScreening --> BankRequest : low risk
    ThreeDSChallenge --> BankRequest : challenge passed
    ThreeDSChallenge --> ChallengeFailed : challenge failed
    BankRequest --> Approved : bank approves
    BankRequest --> SoftDeclined : insufficient funds
    BankRequest --> HardDeclined : card blocked
    SoftDeclined --> BankRequest : retry within 24h
    Approved --> [*]
  }

  Authorization --> Authorized : approval recorded
  Authorization --> Declined : decline recorded

  classDef checkoutStub fill:#ffc00029,stroke:#ffc000,stroke-width:2px,stroke-dasharray:4
  classDef authorizationStub fill:#70dcff29,stroke:#70dcff,stroke-width:2px,stroke-dasharray:4
  class Created checkoutStub
  class Authorized,Declined authorizationStub
  classDef authorization fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  class Authorization authorization
```

## Detail: Capture

Capture runs once for a single shipment or in parts for a split shipment.
A processor timeout sends the capture back for a retry.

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
stateDiagram
  Authorized --> Capture : fulfilment starts

  state Capture {
    [*] --> CaptureRequested
    CaptureRequested --> PartiallyCaptured : split shipment
    CaptureRequested --> FullyCaptured : single shipment
    PartiallyCaptured --> FullyCaptured : final shipment
    PartiallyCaptured --> CaptureFailed : processor timeout
    CaptureFailed --> CaptureRequested : retry capture
    FullyCaptured --> [*]
  }

  Capture --> Settlement : batch closes

  classDef authorizationStub fill:#70dcff29,stroke:#70dcff,stroke-width:2px,stroke-dasharray:4
  classDef settlementStub fill:#92e56f29,stroke:#92e56f,stroke-width:2px,stroke-dasharray:4
  class Authorized authorizationStub
  class Settlement settlementStub
  classDef capture fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  class Capture capture
```

## Detail: Settlement

Batches go to the acquirer at the nightly cutoff.
A rejected batch is corrected and resubmitted.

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
stateDiagram
  Capture --> Settlement : batch closes

  state Settlement {
    [*] --> Batched
    Batched --> Submitted : nightly cutoff
    Submitted --> Funded : acquirer pays out
    Submitted --> Rejected : acquirer rejects batch
    Rejected --> Batched : correct and resubmit
    Funded --> [*]
  }

  Settlement --> Settled : funds reconciled

  classDef captureStub fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px,stroke-dasharray:4
  classDef settlementStub fill:#92e56f29,stroke:#92e56f,stroke-width:2px,stroke-dasharray:4
  class Capture captureStub
  class Settled settlementStub
  classDef settlement fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  class Settlement settlement
```

## Detail: Dispute

A chargeback opens a dispute.
Without a merchant response in 10 days, the merchant loses it.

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
stateDiagram
  Settled --> Dispute : chargeback received

  state Dispute {
    [*] --> Opened
    Opened --> EvidenceSubmitted : merchant responds
    Opened --> Lost : no response in 10 days
    EvidenceSubmitted --> Won : issuer sides with merchant
    EvidenceSubmitted --> Lost : issuer sides with buyer
    Won --> [*]
    Lost --> [*]
  }

  Dispute --> Closed : case resolved

  classDef settlementStub fill:#92e56f29,stroke:#92e56f,stroke-width:2px,stroke-dasharray:4
  classDef closureStub fill:#00e9e029,stroke:#00e9e0,stroke-width:2px,stroke-dasharray:4
  class Settled settlementStub
  class Closed closureStub
  classDef dispute fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  class Dispute dispute
```

## Detail: Refund

An accepted return starts a refund.
A processor rejection sends the refund back for a retry.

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
stateDiagram
  Settled --> Refund : return accepted

  state Refund {
    [*] --> RefundRequested
    RefundRequested --> RefundPending : sent to processor
    RefundPending --> Refunded : processor confirms
    RefundPending --> RefundFailed : processor rejects
    RefundFailed --> RefundRequested : retry refund
    Refunded --> [*]
  }

  Refund --> Closed : refund complete

  classDef settlementStub fill:#92e56f29,stroke:#92e56f,stroke-width:2px,stroke-dasharray:4
  classDef closureStub fill:#00e9e029,stroke:#00e9e0,stroke-width:2px,stroke-dasharray:4
  class Settled settlementStub
  class Closed closureStub
  classDef refund fill:#ffb98f29,stroke:#ffb98f,stroke-width:2px
  class Refund refund
```
