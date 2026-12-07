# Legacy payment lifecycle

Family detector: `stateDiagram`.

## Lifecycle overview

Each composite stage folds to one state here; the views below expand each stage in order.

```mermaid
---
config: {
  "themeVariables": {
    "dropShadow": "none",
    "nodeShadow": false,
    "useGradient": false
  },
  "look": "neo",
  "layout": "elk",
  "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif",
  "htmlLabels": false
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
  classDef authorization fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef capture fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef settlement fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef dispute fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
  classDef refund fill:#adca7b29,stroke:#adca7b,stroke-width:2px
  classDef outcome fill:#9bbeff29,stroke:#9bbeff,stroke-width:2px
  class Authorization authorization
  class Capture capture
  class Settlement settlement
  class Dispute dispute
  class Refund refund
  class Created,Authorized,Settled,Closed outcome
```

## Authorization detail

```mermaid
---
config: {
  "themeVariables": {
    "dropShadow": "none",
    "nodeShadow": false,
    "useGradient": false
  },
  "look": "neo",
  "layout": "elk",
  "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif",
  "htmlLabels": false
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
  classDef outcome fill:#9bbeff29,stroke:#9bbeff,stroke-width:2px
  class Created outcome
  class Authorized outcome
  style Authorization fill:#c3affd29,stroke:#c3affd,stroke-width:2px
```

## Capture detail

```mermaid
---
config: {
  "themeVariables": {
    "dropShadow": "none",
    "nodeShadow": false,
    "useGradient": false
  },
  "look": "neo",
  "layout": "elk",
  "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif",
  "htmlLabels": false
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
  classDef outcome fill:#9bbeff29,stroke:#9bbeff,stroke-width:2px
  classDef settlement fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  class Authorized outcome
  class Settlement settlement
  style Capture fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
```

## Settlement detail

```mermaid
---
config: {
  "themeVariables": {
    "dropShadow": "none",
    "nodeShadow": false,
    "useGradient": false
  },
  "look": "neo",
  "layout": "elk",
  "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif",
  "htmlLabels": false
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
  classDef capture fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef outcome fill:#9bbeff29,stroke:#9bbeff,stroke-width:2px
  class Capture capture
  class Settled outcome
  style Settlement fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
```

## Dispute detail

```mermaid
---
config: {
  "themeVariables": {
    "dropShadow": "none",
    "nodeShadow": false,
    "useGradient": false
  },
  "look": "neo",
  "layout": "elk",
  "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif",
  "htmlLabels": false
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
  classDef outcome fill:#9bbeff29,stroke:#9bbeff,stroke-width:2px
  class Settled outcome
  class Closed outcome
  style Dispute fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
```

## Refund detail

```mermaid
---
config: {
  "themeVariables": {
    "dropShadow": "none",
    "nodeShadow": false,
    "useGradient": false
  },
  "look": "neo",
  "layout": "elk",
  "fontFamily": "\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif",
  "htmlLabels": false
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
  classDef outcome fill:#9bbeff29,stroke:#9bbeff,stroke-width:2px
  class Settled outcome
  class Closed outcome
  style Refund fill:#adca7b29,stroke:#adca7b,stroke-width:2px
```
