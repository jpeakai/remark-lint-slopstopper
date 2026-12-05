# Legacy payment lifecycle

Family detector: `stateDiagram`.

```mermaid
---
config: {"themeVariables":{"primaryTextColor":"#fff","primaryColor":"#fff","mainBkg":"#fff"}}
---
stateDiagram
  [*] --> Created
  Created --> Authorization : submit to bank
  Created --> Abandoned : buyer leaves checkout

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
  Authorized --> Voided : customer cancels
  Authorized --> Expired : hold lapses after 7 days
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

  state Settlement {
    [*] --> Batched
    Batched --> Submitted : nightly cutoff
    Submitted --> Funded : acquirer pays out
    Submitted --> Rejected : acquirer rejects batch
    Rejected --> Batched : correct and resubmit
    Funded --> [*]
  }

  Settlement --> Settled : funds reconciled
  Settled --> Dispute : chargeback received
  Settled --> Refund : return accepted

  state Dispute {
    [*] --> Opened
    Opened --> EvidenceSubmitted : merchant responds
    Opened --> Lost : no response in 10 days
    EvidenceSubmitted --> Won : issuer sides with merchant
    EvidenceSubmitted --> Lost : issuer sides with buyer
    Won --> [*]
    Lost --> [*]
  }

  state Refund {
    [*] --> RefundRequested
    RefundRequested --> RefundPending : sent to processor
    RefundPending --> Refunded : processor confirms
    RefundPending --> RefundFailed : processor rejects
    RefundFailed --> RefundRequested : retry refund
    Refunded --> [*]
  }

  Dispute --> Closed : case resolved
  Refund --> Closed : refund complete
  Declined --> [*]
  Abandoned --> [*]
  Voided --> [*]
  Expired --> [*]
  Closed --> [*]
```
