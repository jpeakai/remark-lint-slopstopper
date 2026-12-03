# Legacy payment lifecycle

## Overview

The overview shows transitions between lifecycle states.
Each detail expands one composite state and shows its entry and exit transitions.
Dashed outlines mark states outside that composite.

```mermaid
---
config: {"look":"classic","themeVariables":{"stateBkg":"#ebeffa","mainBkg":"#ebeffa","primaryTextColor":"#1c1a20","stateLabelColor":"#1c1a20","transitionColor":"#727272","lineColor":"#727272","specialStateColor":"#727272","innerEndBackground":"#727272","stateBorder":"#5d73a8","strokeWidth":2,"labelBackgroundColor":"#faf8f9","edgeLabelBackground":"#faf8f9","transitionLabelColor":"#1c1a20","tertiaryTextColor":"#1c1a20"}}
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

  classDef authorization fill:#c3affd,stroke:#7d68a4,color:#1c1a20
  class Authorization authorization
  classDef capture fill:#e9b26a,stroke:#946c2d,color:#1c1a20
  class Capture capture
  classDef settlement fill:#58d1e5,stroke:#148396,color:#1c1a20
  class Settlement settlement
  classDef dispute fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20
  class Dispute dispute
  classDef refund fill:#adca7b,stroke:#647f42,color:#1c1a20
  class Refund refund
```

<details markdown="1">
<summary>Authorization</summary>

```mermaid
---
config: {"look":"classic","themeVariables":{"stateBkg":"#c3affd","mainBkg":"#c3affd","primaryTextColor":"#1c1a20","stateLabelColor":"#1c1a20","transitionColor":"#727272","lineColor":"#727272","specialStateColor":"#727272","innerEndBackground":"#727272","stateBorder":"#7d68a4","strokeWidth":2,"labelBackgroundColor":"#faf8f9","edgeLabelBackground":"#faf8f9","transitionLabelColor":"#1c1a20","tertiaryTextColor":"#1c1a20","compositeBackground":"#f1ecfa","compositeTitleBackground":"#c3affd"}}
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

  classDef createdStub fill:#ebeffa,stroke:#5d73a8,color:#1c1a20,stroke-dasharray:4 3
  class Created createdStub
  classDef authorizedStub fill:#ebeffa,stroke:#5d73a8,color:#1c1a20,stroke-dasharray:4 3
  class Authorized authorizedStub
  classDef declinedStub fill:#ebeffa,stroke:#5d73a8,color:#1c1a20,stroke-dasharray:4 3
  class Declined declinedStub
```

</details>

<details markdown="1">
<summary>Capture</summary>

```mermaid
---
config: {"look":"classic","themeVariables":{"stateBkg":"#e9b26a","mainBkg":"#e9b26a","primaryTextColor":"#1c1a20","stateLabelColor":"#1c1a20","transitionColor":"#727272","lineColor":"#727272","specialStateColor":"#727272","innerEndBackground":"#727272","stateBorder":"#946c2d","strokeWidth":2,"labelBackgroundColor":"#faf8f9","edgeLabelBackground":"#faf8f9","transitionLabelColor":"#1c1a20","tertiaryTextColor":"#1c1a20","compositeBackground":"#f7ede2","compositeTitleBackground":"#e9b26a"}}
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

  classDef authorizedStub fill:#ebeffa,stroke:#5d73a8,color:#1c1a20,stroke-dasharray:4 3
  class Authorized authorizedStub
  classDef settlementStub fill:#58d1e5,stroke:#148396,color:#1c1a20,stroke-dasharray:4 3
  class Settlement settlementStub
```

</details>

<details markdown="1">
<summary>Settlement</summary>

```mermaid
---
config: {"look":"classic","themeVariables":{"stateBkg":"#58d1e5","mainBkg":"#58d1e5","primaryTextColor":"#1c1a20","stateLabelColor":"#1c1a20","transitionColor":"#727272","lineColor":"#727272","specialStateColor":"#727272","innerEndBackground":"#727272","stateBorder":"#148396","strokeWidth":2,"labelBackgroundColor":"#faf8f9","edgeLabelBackground":"#faf8f9","transitionLabelColor":"#1c1a20","tertiaryTextColor":"#1c1a20","compositeBackground":"#e0f2f6","compositeTitleBackground":"#58d1e5"}}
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

  classDef captureStub fill:#e9b26a,stroke:#946c2d,color:#1c1a20,stroke-dasharray:4 3
  class Capture captureStub
  classDef settledStub fill:#ebeffa,stroke:#5d73a8,color:#1c1a20,stroke-dasharray:4 3
  class Settled settledStub
```

</details>

<details markdown="1">
<summary>Dispute</summary>

```mermaid
---
config: {"look":"classic","themeVariables":{"stateBkg":"#f2a0cb","mainBkg":"#f2a0cb","primaryTextColor":"#1c1a20","stateLabelColor":"#1c1a20","transitionColor":"#727272","lineColor":"#727272","specialStateColor":"#727272","innerEndBackground":"#727272","stateBorder":"#9e5c7c","strokeWidth":2,"labelBackgroundColor":"#faf8f9","edgeLabelBackground":"#faf8f9","transitionLabelColor":"#1c1a20","tertiaryTextColor":"#1c1a20","compositeBackground":"#f9eaf2","compositeTitleBackground":"#f2a0cb"}}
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

  classDef settledStub fill:#ebeffa,stroke:#5d73a8,color:#1c1a20,stroke-dasharray:4 3
  class Settled settledStub
  classDef closedStub fill:#ebeffa,stroke:#5d73a8,color:#1c1a20,stroke-dasharray:4 3
  class Closed closedStub
```

</details>

<details markdown="1">
<summary>Refund</summary>

```mermaid
---
config: {"look":"classic","themeVariables":{"stateBkg":"#adca7b","mainBkg":"#adca7b","primaryTextColor":"#1c1a20","stateLabelColor":"#1c1a20","transitionColor":"#727272","lineColor":"#727272","specialStateColor":"#727272","innerEndBackground":"#727272","stateBorder":"#647f42","strokeWidth":2,"labelBackgroundColor":"#faf8f9","edgeLabelBackground":"#faf8f9","transitionLabelColor":"#1c1a20","tertiaryTextColor":"#1c1a20","compositeBackground":"#eef1e5","compositeTitleBackground":"#adca7b"}}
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

  classDef settledStub fill:#ebeffa,stroke:#5d73a8,color:#1c1a20,stroke-dasharray:4 3
  class Settled settledStub
  classDef closedStub fill:#ebeffa,stroke:#5d73a8,color:#1c1a20,stroke-dasharray:4 3
  class Closed closedStub
```

</details>
