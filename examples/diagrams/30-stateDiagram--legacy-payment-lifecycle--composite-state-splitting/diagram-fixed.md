# Legacy payment lifecycle

Family detector: `stateDiagram`.

The lifecycle splits into one overview and one detail per composite phase.
Each phase keeps its own hue in every view.
Blue marks lifecycle milestones and orange marks exits.

## Lifecycle overview

Each composite phase folds to a single dashed state here; its detail follows below.

```mermaid
---
config: {"themeVariables":{"primaryColor":"#9bbeff","mainBkg":"#9bbeff","stateBkg":"#9bbeff","primaryTextColor":"#1c1a20","primaryBorderColor":"#5d73a8","textColor":"#1c1a20","lineColor":"#898788","transitionColor":"#898788","transitionLabelColor":"#1c1a20","edgeLabelBackground":"#faf8f9","labelBackgroundColor":"#faf8f9","stateLabelColor":"#1c1a20","specialStateColor":"#898788","innerEndBackground":"#898788","compositeBackground":"#faf8f9","compositeTitleBackground":"#faf8f9","titleColor":"#1c1a20"}}
---
stateDiagram
  classDef milestone fill:#9bbeff,stroke:#5d73a8,stroke-width:2px,color:#1c1a20
  classDef exit fill:#fba587,stroke:#a36246,stroke-width:2px,color:#1c1a20
  classDef authorization fill:#c3affd,stroke:#7d68a4,stroke-width:3px,stroke-dasharray:6 3,color:#1c1a20
  classDef capture fill:#e9b26a,stroke:#946c2d,stroke-width:3px,stroke-dasharray:6 3,color:#1c1a20
  classDef settlement fill:#58d1e5,stroke:#148396,stroke-width:3px,stroke-dasharray:6 3,color:#1c1a20
  classDef dispute fill:#f2a0cb,stroke:#9e5c7c,stroke-width:3px,stroke-dasharray:6 3,color:#1c1a20
  classDef refund fill:#adca7b,stroke:#647f42,stroke-width:3px,stroke-dasharray:6 3,color:#1c1a20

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

  class Created,Authorized,Settled,Closed milestone
  class Abandoned,Declined,Voided,Expired exit
  class Authorization authorization
  class Capture capture
  class Settlement settlement
  class Dispute dispute
  class Refund refund
```

## Authorization detail

```mermaid
---
config: {"themeVariables":{"primaryColor":"#c3affd","mainBkg":"#c3affd","stateBkg":"#c3affd","primaryTextColor":"#1c1a20","primaryBorderColor":"#7d68a4","textColor":"#1c1a20","lineColor":"#898788","transitionColor":"#898788","transitionLabelColor":"#1c1a20","edgeLabelBackground":"#faf8f9","labelBackgroundColor":"#faf8f9","stateLabelColor":"#1c1a20","specialStateColor":"#898788","innerEndBackground":"#898788","compositeBackground":"#f1ecfa","compositeTitleBackground":"#f1ecfa","compositeBorder":"#7d68a4","titleColor":"#1c1a20"}}
---
stateDiagram
  classDef authorization fill:#c3affd,stroke:#7d68a4,stroke-width:2px,color:#1c1a20
  classDef milestoneStub fill:#9bbeff,stroke:#5d73a8,stroke-width:2px,stroke-dasharray:4 3,color:#1c1a20
  classDef exitStub fill:#fba587,stroke:#a36246,stroke-width:2px,stroke-dasharray:4 3,color:#1c1a20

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

  class RiskScreening,ThreeDSChallenge,BankRequest,ChallengeFailed,Approved,SoftDeclined,HardDeclined authorization
  class Created,Authorized milestoneStub
  class Declined exitStub
```

## Capture detail

```mermaid
---
config: {"themeVariables":{"primaryColor":"#e9b26a","mainBkg":"#e9b26a","stateBkg":"#e9b26a","primaryTextColor":"#1c1a20","primaryBorderColor":"#946c2d","textColor":"#1c1a20","lineColor":"#898788","transitionColor":"#898788","transitionLabelColor":"#1c1a20","edgeLabelBackground":"#faf8f9","labelBackgroundColor":"#faf8f9","stateLabelColor":"#1c1a20","specialStateColor":"#898788","innerEndBackground":"#898788","compositeBackground":"#f7ede2","compositeTitleBackground":"#f7ede2","compositeBorder":"#946c2d","titleColor":"#1c1a20"}}
---
stateDiagram
  classDef capture fill:#e9b26a,stroke:#946c2d,stroke-width:2px,color:#1c1a20
  classDef milestoneStub fill:#9bbeff,stroke:#5d73a8,stroke-width:2px,stroke-dasharray:4 3,color:#1c1a20
  classDef settlementStub fill:#58d1e5,stroke:#148396,stroke-width:2px,stroke-dasharray:4 3,color:#1c1a20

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

  class CaptureRequested,PartiallyCaptured,FullyCaptured,CaptureFailed capture
  class Authorized milestoneStub
  class Settlement settlementStub
```

## Settlement detail

```mermaid
---
config: {"themeVariables":{"primaryColor":"#58d1e5","mainBkg":"#58d1e5","stateBkg":"#58d1e5","primaryTextColor":"#1c1a20","primaryBorderColor":"#148396","textColor":"#1c1a20","lineColor":"#898788","transitionColor":"#898788","transitionLabelColor":"#1c1a20","edgeLabelBackground":"#faf8f9","labelBackgroundColor":"#faf8f9","stateLabelColor":"#1c1a20","specialStateColor":"#898788","innerEndBackground":"#898788","compositeBackground":"#e0f2f6","compositeTitleBackground":"#e0f2f6","compositeBorder":"#148396","titleColor":"#1c1a20"}}
---
stateDiagram
  classDef settlement fill:#58d1e5,stroke:#148396,stroke-width:2px,color:#1c1a20
  classDef captureStub fill:#e9b26a,stroke:#946c2d,stroke-width:2px,stroke-dasharray:4 3,color:#1c1a20
  classDef milestoneStub fill:#9bbeff,stroke:#5d73a8,stroke-width:2px,stroke-dasharray:4 3,color:#1c1a20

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

  class Batched,Submitted,Funded,Rejected settlement
  class Capture captureStub
  class Settled milestoneStub
```

## Dispute detail

```mermaid
---
config: {"themeVariables":{"primaryColor":"#f2a0cb","mainBkg":"#f2a0cb","stateBkg":"#f2a0cb","primaryTextColor":"#1c1a20","primaryBorderColor":"#9e5c7c","textColor":"#1c1a20","lineColor":"#898788","transitionColor":"#898788","transitionLabelColor":"#1c1a20","edgeLabelBackground":"#faf8f9","labelBackgroundColor":"#faf8f9","stateLabelColor":"#1c1a20","specialStateColor":"#898788","innerEndBackground":"#898788","compositeBackground":"#f9eaf2","compositeTitleBackground":"#f9eaf2","compositeBorder":"#9e5c7c","titleColor":"#1c1a20"}}
---
stateDiagram
  classDef dispute fill:#f2a0cb,stroke:#9e5c7c,stroke-width:2px,color:#1c1a20
  classDef milestoneStub fill:#9bbeff,stroke:#5d73a8,stroke-width:2px,stroke-dasharray:4 3,color:#1c1a20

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

  class Opened,EvidenceSubmitted,Won,Lost dispute
  class Settled,Closed milestoneStub
```

## Refund detail

```mermaid
---
config: {"themeVariables":{"primaryColor":"#adca7b","mainBkg":"#adca7b","stateBkg":"#adca7b","primaryTextColor":"#1c1a20","primaryBorderColor":"#647f42","textColor":"#1c1a20","lineColor":"#898788","transitionColor":"#898788","transitionLabelColor":"#1c1a20","edgeLabelBackground":"#faf8f9","labelBackgroundColor":"#faf8f9","stateLabelColor":"#1c1a20","specialStateColor":"#898788","innerEndBackground":"#898788","compositeBackground":"#eef1e5","compositeTitleBackground":"#eef1e5","compositeBorder":"#647f42","titleColor":"#1c1a20"}}
---
stateDiagram
  classDef refund fill:#adca7b,stroke:#647f42,stroke-width:2px,color:#1c1a20
  classDef milestoneStub fill:#9bbeff,stroke:#5d73a8,stroke-width:2px,stroke-dasharray:4 3,color:#1c1a20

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

  class RefundRequested,RefundPending,Refunded,RefundFailed refund
  class Settled,Closed milestoneStub
```
