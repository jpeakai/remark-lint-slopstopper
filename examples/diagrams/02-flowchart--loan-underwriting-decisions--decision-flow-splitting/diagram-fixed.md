# Loan underwriting decisions

Expected VCS: 65 from 41 nodes and 48 edges.

The flow is split into five stages.
The overview comes first, then one detail per stage.
Dashed nodes are stubs: they name a step that lives in another stage's detail.

## Overview of the underwriting stages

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
  htmlLabels: false
---
flowchart TD
  screening["Identity and sanctions screening"]
  credit["Credit assessment"]
  afford["Affordability"]
  fraudpricing["Fraud review and pricing"]
  approval["Approval and offer"]
  screening -->|"Cleared"| credit
  credit -->|"Score accepted"| afford
  afford -->|"Affordable"| fraudpricing
  fraudpricing -->|"Priced"| approval
  classDef screening fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef credit fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef afford fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef fraudpricing fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  classDef approval fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  class screening screening
  class credit credit
  class afford afford
  class fraudpricing fraudpricing
  class approval approval
```

## Identity and sanctions screening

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
  htmlLabels: false
---
flowchart TD
  subgraph screening["Identity and sanctions screening"]
    start(["Application received"]) --> kyc{"Identity verified?"}
    kyc -->|No| kycdoc["Request ID documents"] --> kycwait{"Documents within 14 days?"}
    kycwait -->|No| declinekyc(["Decline: identity"])
    kycwait -->|Yes| kyc
    kyc -->|Yes| sanctions{"Sanctions list hit?"}
    sanctions -->|Yes| compliance["Refer to compliance"] --> compok{"Compliance clears?"}
    compok -->|No| declinesan(["Decline: sanctions"])
  end
  compok -->|Yes| bureau["Pull credit bureau file"]
  sanctions -->|No| bureau
  classDef screening fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef creditStub fill:#70dcff29,stroke:#70dcff,stroke-width:2px,stroke-dasharray:4
  class screening screening
  class bureau creditStub
```

## Credit assessment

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
  htmlLabels: false
---
flowchart TD
  compok{"Compliance clears?"} -->|Yes| bureau
  sanctions{"Sanctions list hit?"} -->|No| bureau
  subgraph credit["Credit assessment"]
    bureau["Pull credit bureau file"] --> thin{"Thin file?"}
    thin -->|Yes| alt["Score with open banking data"] --> altscore{"Alt score above 620?"}
    altscore -->|No| declinethin(["Decline: insufficient history"])
    thin -->|No| score{"Bureau score above 680?"}
    score -->|No| score2{"Score above 600?"}
    score2 -->|No| declinescore(["Decline: credit score"])
    score2 -->|Yes| secured{"Offer secured product?"}
    secured -->|Yes| collat["Collateral valuation"] --> ltv{"LTV under 80%?"}
    ltv -->|No| declineltv(["Decline: collateral"])
    secured -->|No| declinescore
  end
  altscore -->|Yes| income["Verify income"]
  ltv -->|Yes| income
  score -->|Yes| income
  classDef credit fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef screeningStub fill:#ffc00029,stroke:#ffc000,stroke-width:2px,stroke-dasharray:4
  classDef affordStub fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px,stroke-dasharray:4
  class credit credit
  class compok,sanctions screeningStub
  class income affordStub
```

## Affordability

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
  htmlLabels: false
---
flowchart TD
  altscore{"Alt score above 620?"} -->|Yes| income
  ltv{"LTV under 80%?"} -->|Yes| income
  score{"Bureau score above 680?"} -->|Yes| income
  subgraph afford["Affordability"]
    income["Verify income"] --> dti{"Debt-to-income under 40%?"}
    dti -->|No| reduce{"Lower amount fits DTI?"}
    reduce -->|No| declinedti(["Decline: affordability"])
    reduce -->|Yes| counter["Counter-offer lower amount"] --> accept{"Applicant accepts?"}
    accept -->|No| withdrawn(["Withdrawn"])
  end
  accept -->|Yes| fraud{"Fraud model flags?"}
  dti -->|Yes| fraud
  classDef afford fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef creditStub fill:#70dcff29,stroke:#70dcff,stroke-width:2px,stroke-dasharray:4
  classDef fraudpricingStub fill:#92e56f29,stroke:#92e56f,stroke-width:2px,stroke-dasharray:4
  class afford afford
  class altscore,ltv,score creditStub
  class fraud fraudpricingStub
```

## Fraud review and pricing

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
  htmlLabels: false
---
flowchart TD
  accept{"Applicant accepts?"} -->|Yes| fraud
  dti{"Debt-to-income under 40%?"} -->|Yes| fraud
  subgraph fraudpricing["Fraud review and pricing"]
    fraud{"Fraud model flags?"} -->|Yes| manual["Manual fraud review"] --> fraudok{"Reviewer clears?"}
    fraudok -->|No| declinefraud(["Decline: fraud"])
    fraudok -->|Yes| pricing
    fraud -->|No| pricing["Risk-based pricing"]
  end
  pricing --> large{"Amount above 50k?"}
  classDef fraudpricing fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  classDef affordStub fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px,stroke-dasharray:4
  classDef approvalStub fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px,stroke-dasharray:4
  class fraudpricing fraudpricing
  class accept,dti affordStub
  class large approvalStub
```

## Approval and offer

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
  htmlLabels: false
---
flowchart TD
  pricing["Risk-based pricing"] --> large
  subgraph approval["Approval and offer"]
    large{"Amount above 50k?"} -->|Yes| senior["Senior underwriter sign-off"] --> signed{"Signed off?"}
    signed -->|No| declinesenior(["Decline: underwriter"])
    signed -->|Yes| offer
    large -->|No| offer["Issue offer"]
    offer --> esign{"E-signed within 30 days?"}
    esign -->|No| expired(["Offer expired"])
    esign -->|Yes| disburse(["Disburse funds"])
  end
  classDef approval fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  classDef fraudpricingStub fill:#92e56f29,stroke:#92e56f,stroke-width:2px,stroke-dasharray:4
  class approval approval
  class pricing fraudpricingStub
```
