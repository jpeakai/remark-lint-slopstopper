# Legacy payment lifecycle

Family detector: `stateDiagram`.

The lifecycle splits into one overview and one detail per composite state.
Each composite keeps its hue in every view:

- Authorization is amber.
- Capture is cyan.
- Settlement is pink.
- Dispute is green.
- Refund is periwinkle.

Neutral grey marks top-level states outside any composite.

## Overview with composites folded

```mermaid
---
config: {"theme":"base","themeVariables":{"background":"#ffffff","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","stateBkg":"#f3f3f3","primaryTextColor":"#1a1818","nodeTextColor":"#1a1818","stateLabelColor":"#1a1818","primaryBorderColor":"#878787","lineColor":"#878787","transitionColor":"#878787","transitionLabelColor":"#1a1818","labelBackgroundColor":"#ffffff","edgeLabelBackground":"#ffffff","stateEdgeLabelBackground":"#ffffff","textColor":"#767676","titleColor":"#767676","compositeBackground":"#ffffff00","compositeTitleBackground":"#ffffff00","altBackground":"#ffffff00","specialStateColor":"#878787","innerEndBackground":"#878787"}}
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

  classDef authorizationNode fill:#ffc000,stroke:#9b7800,stroke-width:2px,color:#1a1818
  classDef captureNode fill:#70dcff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  classDef settlementNode fill:#ffb2c9,stroke:#a66979,stroke-width:2px,color:#1a1818
  classDef disputeNode fill:#92e56f,stroke:#459238,stroke-width:2px,color:#1a1818
  classDef refundNode fill:#bbc8ff,stroke:#747aa5,stroke-width:2px,color:#1a1818
  class Authorization authorizationNode
  class Capture captureNode
  class Settlement settlementNode
  class Dispute disputeNode
  class Refund refundNode
```

## Authorization detail

```mermaid
---
config: {"theme":"base","themeVariables":{"background":"#ffffff","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","stateBkg":"#f3f3f3","primaryTextColor":"#1a1818","nodeTextColor":"#1a1818","stateLabelColor":"#1a1818","primaryBorderColor":"#878787","lineColor":"#878787","transitionColor":"#878787","transitionLabelColor":"#1a1818","labelBackgroundColor":"#ffffff","edgeLabelBackground":"#ffffff","stateEdgeLabelBackground":"#ffffff","textColor":"#767676","titleColor":"#767676","compositeBackground":"#ffffff00","compositeTitleBackground":"#ffffff00","altBackground":"#ffffff00","specialStateColor":"#878787","innerEndBackground":"#878787"}}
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

  classDef authorization fill:#ffedb8,stroke:#9b7800,stroke-width:2px,color:#1a1818
  class Authorization authorization
```

## Capture detail

```mermaid
---
config: {"theme":"base","themeVariables":{"background":"#ffffff","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","stateBkg":"#f3f3f3","primaryTextColor":"#1a1818","nodeTextColor":"#1a1818","stateLabelColor":"#1a1818","primaryBorderColor":"#878787","lineColor":"#878787","transitionColor":"#878787","transitionLabelColor":"#1a1818","labelBackgroundColor":"#ffffff","edgeLabelBackground":"#ffffff","stateEdgeLabelBackground":"#ffffff","textColor":"#767676","titleColor":"#767676","compositeBackground":"#ffffff00","compositeTitleBackground":"#ffffff00","altBackground":"#ffffff00","specialStateColor":"#878787","innerEndBackground":"#878787"}}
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

  classDef capture fill:#d7f5ff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  classDef settlementNode fill:#ffb2c9,stroke:#a66979,stroke-width:2px,color:#1a1818
  class Capture capture
  class Settlement settlementNode
```

## Settlement detail

```mermaid
---
config: {"theme":"base","themeVariables":{"background":"#ffffff","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","stateBkg":"#f3f3f3","primaryTextColor":"#1a1818","nodeTextColor":"#1a1818","stateLabelColor":"#1a1818","primaryBorderColor":"#878787","lineColor":"#878787","transitionColor":"#878787","transitionLabelColor":"#1a1818","labelBackgroundColor":"#ffffff","edgeLabelBackground":"#ffffff","stateEdgeLabelBackground":"#ffffff","textColor":"#767676","titleColor":"#767676","compositeBackground":"#ffffff00","compositeTitleBackground":"#ffffff00","altBackground":"#ffffff00","specialStateColor":"#878787","innerEndBackground":"#878787"}}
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

  classDef settlement fill:#ffe9f0,stroke:#a66979,stroke-width:2px,color:#1a1818
  classDef captureNode fill:#70dcff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  class Settlement settlement
  class Capture captureNode
```

## Dispute detail

```mermaid
---
config: {"theme":"base","themeVariables":{"background":"#ffffff","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","stateBkg":"#f3f3f3","primaryTextColor":"#1a1818","nodeTextColor":"#1a1818","stateLabelColor":"#1a1818","primaryBorderColor":"#878787","lineColor":"#878787","transitionColor":"#878787","transitionLabelColor":"#1a1818","labelBackgroundColor":"#ffffff","edgeLabelBackground":"#ffffff","stateEdgeLabelBackground":"#ffffff","textColor":"#767676","titleColor":"#767676","compositeBackground":"#ffffff00","compositeTitleBackground":"#ffffff00","altBackground":"#ffffff00","specialStateColor":"#878787","innerEndBackground":"#878787"}}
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

  classDef dispute fill:#e0f8d7,stroke:#459238,stroke-width:2px,color:#1a1818
  class Dispute dispute
```

## Refund detail

```mermaid
---
config: {"theme":"base","themeVariables":{"background":"#ffffff","primaryColor":"#f3f3f3","mainBkg":"#f3f3f3","stateBkg":"#f3f3f3","primaryTextColor":"#1a1818","nodeTextColor":"#1a1818","stateLabelColor":"#1a1818","primaryBorderColor":"#878787","lineColor":"#878787","transitionColor":"#878787","transitionLabelColor":"#1a1818","labelBackgroundColor":"#ffffff","edgeLabelBackground":"#ffffff","stateEdgeLabelBackground":"#ffffff","textColor":"#767676","titleColor":"#767676","compositeBackground":"#ffffff00","compositeTitleBackground":"#ffffff00","altBackground":"#ffffff00","specialStateColor":"#878787","innerEndBackground":"#878787"}}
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

  classDef refund fill:#ecf0ff,stroke:#747aa5,stroke-width:2px,color:#1a1818
  class Refund refund
```
