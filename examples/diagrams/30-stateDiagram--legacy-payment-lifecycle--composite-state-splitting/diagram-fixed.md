# Legacy payment lifecycle

Family detector: `stateDiagram`.

The lifecycle splits into one overview and one detail per composite state.
Each composite keeps its colour in every view, and each detail draws the states outside it as stubs.

## Overview of the payment lifecycle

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
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
    "htmlLabels": false,
    "state": { "wrappingWidth": 200 }
  }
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

  classDef authorization fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef capture fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef settlement fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef dispute fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  classDef refund fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  class Authorization authorization
  class Capture capture
  class Settlement settlement
  class Dispute dispute
  class Refund refund
```

## Authorization detail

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
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
    "htmlLabels": false,
    "state": { "wrappingWidth": 200 }
  }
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

  classDef authorization fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  class Authorization authorization
```

## Capture detail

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
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
    "htmlLabels": false,
    "state": { "wrappingWidth": 200 }
  }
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

  classDef settlement fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  class Settlement settlement
  classDef capture fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  class Capture capture
```

## Settlement detail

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
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
    "htmlLabels": false,
    "state": { "wrappingWidth": 200 }
  }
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

  classDef capture fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef settlement fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  class Capture capture
  class Settlement settlement
```

## Dispute detail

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
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
    "htmlLabels": false,
    "state": { "wrappingWidth": 200 }
  }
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

  classDef dispute fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  class Dispute dispute
```

## Refund detail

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
    "fontFamily": "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif",
    "htmlLabels": false,
    "state": { "wrappingWidth": 200 }
  }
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

  classDef refund fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  class Refund refund
```
