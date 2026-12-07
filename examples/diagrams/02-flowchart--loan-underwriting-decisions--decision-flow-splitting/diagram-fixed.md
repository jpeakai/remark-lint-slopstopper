# Loan underwriting decisions

Expected VCS: 65 from 41 nodes and 48 edges.

The flow is split into one overview and four stage views.
Each stage view keeps every node, label and branch of its stage in the original order.
A node that starts the next stage is repeated at the end of a view as a handoff.
Purple marks a decline or a dead end, amber marks a human review, cyan marks funds paid out and pink marks a handoff.

## Overview of the stages

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  start(["Application received"]) --> screen["Identity and sanctions checks"]
  screen --> bureau["Pull credit bureau file"]
  bureau --> credit["Credit score checks"]
  credit --> income["Verify income"]
  income --> afford["Affordability and fraud checks"]
  afford --> pricing["Risk-based pricing"]
  pricing --> close["Sign-off, offer and e-signature"]
  close --> disburse(["Disburse funds"])
  class bureau,income,pricing step
  class disburse approve
  classDef decline fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef review fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef approve fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef step fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
```

## Identity and sanctions checks

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  start(["Application received"]) --> kyc{"Identity verified?"}
  kyc -->|No| kycdoc["Request ID documents"] --> kycwait{"Documents within 14 days?"}
  kycwait -->|No| declinekyc(["Decline: identity"])
  kycwait -->|Yes| kyc
  kyc -->|Yes| sanctions{"Sanctions list hit?"}
  sanctions -->|Yes| compliance["Refer to compliance"] --> compok{"Compliance clears?"}
  compok -->|No| declinesan(["Decline: sanctions"])
  compok -->|Yes| bureau
  sanctions -->|No| bureau["Pull credit bureau file"]
  class declinekyc,declinesan decline
  class compliance review
  class bureau step
  classDef decline fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef review fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef approve fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef step fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
```

## Credit score checks

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  bureau["Pull credit bureau file"] --> thin{"Thin file?"}
  thin -->|Yes| alt["Score with open banking data"] --> altscore{"Alt score above 620?"}
  altscore -->|No| declinethin(["Decline: insufficient history"])
  altscore -->|Yes| income
  thin -->|No| score{"Bureau score above 680?"}
  score -->|No| score2{"Score above 600?"}
  score2 -->|No| declinescore(["Decline: credit score"])
  score2 -->|Yes| secured{"Offer secured product?"}
  secured -->|Yes| collat["Collateral valuation"] --> ltv{"LTV under 80%?"}
  ltv -->|No| declineltv(["Decline: collateral"])
  ltv -->|Yes| income
  secured -->|No| declinescore
  score -->|Yes| income["Verify income"]
  class declinethin,declinescore,declineltv decline
  class bureau,income step
  classDef decline fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef review fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef approve fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef step fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
```

## Affordability and fraud checks

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  income["Verify income"] --> dti{"Debt-to-income under 40%?"}
  dti -->|No| reduce{"Lower amount fits DTI?"}
  reduce -->|No| declinedti(["Decline: affordability"])
  reduce -->|Yes| counter["Counter-offer lower amount"] --> accept{"Applicant accepts?"}
  accept -->|No| withdrawn(["Withdrawn"])
  accept -->|Yes| fraud
  dti -->|Yes| fraud{"Fraud model flags?"}
  fraud -->|Yes| manual["Manual fraud review"] --> fraudok{"Reviewer clears?"}
  fraudok -->|No| declinefraud(["Decline: fraud"])
  fraudok -->|Yes| pricing
  fraud -->|No| pricing["Risk-based pricing"]
  class declinedti,withdrawn,declinefraud decline
  class manual review
  class income,pricing step
  classDef decline fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef review fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef approve fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef step fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
```

## Sign-off, offer and e-signature

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: '"Fira Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif'
  htmlLabels: false
---
flowchart TD
  pricing["Risk-based pricing"] --> large{"Amount above 50k?"}
  large -->|Yes| senior["Senior underwriter sign-off"] --> signed{"Signed off?"}
  signed -->|No| declinesenior(["Decline: underwriter"])
  signed -->|Yes| offer
  large -->|No| offer["Issue offer"]
  offer --> esign{"E-signed within 30 days?"}
  esign -->|No| expired(["Offer expired"])
  esign -->|Yes| disburse(["Disburse funds"])
  class declinesenior,expired decline
  class senior review
  class pricing step
  class disburse approve
  classDef decline fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  classDef review fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  classDef approve fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  classDef step fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
```
