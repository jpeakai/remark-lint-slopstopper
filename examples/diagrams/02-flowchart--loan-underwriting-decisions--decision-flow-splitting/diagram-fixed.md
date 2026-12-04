# Loan underwriting decisions

The original single flowchart scores VCS 65 from 41 nodes and 48 edges.
This repair splits it into one overview and five stage details.
Each stage keeps one hue in every view.
Each detail draws the nodes of neighbouring stages as plain-named boundary stubs in that stage's hue.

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
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
flowchart TD
  screening[["Identity and sanctions screening"]]
  credit[["Credit assessment"]]
  affordability[["Affordability"]]
  approval[["Fraud, pricing and approval"]]
  offer[["Offer and disbursement"]]
  screening -->|"No sanctions hit, or compliance clears"| credit
  credit -->|"Score, alt score or collateral qualifies"| affordability
  affordability -->|"DTI fits, or counter-offer accepted"| approval
  approval -->|"Under 50k, or signed off"| offer
  classDef screening fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef credit fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef affordability fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef approval fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  classDef offer fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  class screening screening
  class credit credit
  class affordability affordability
  class approval approval
  class offer offer
```

## Identity and sanctions screening detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
flowchart TD
  subgraph screeningStage["Identity and sanctions screening"]
    start(["Application received"]) --> kyc{"Identity verified?"}
    kyc -->|No| kycdoc["Request ID documents"] --> kycwait{"Documents within 14 days?"}
    kycwait -->|No| declinekyc(["Decline: identity"])
    kycwait -->|Yes| kyc
    kyc -->|Yes| sanctions{"Sanctions list hit?"}
    sanctions -->|Yes| compliance["Refer to compliance"] --> compok{"Compliance clears?"}
    compok -->|No| declinesan(["Decline: sanctions"])
  end
  bureau["Pull credit bureau file"]
  compok -->|Yes| bureau
  sanctions -->|No| bureau
  classDef screening fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef credit fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  class screeningStage screening
  class bureau credit
```

## Credit assessment detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
flowchart TD
  sanctions["Sanctions list hit?"]
  compok["Compliance clears?"]
  subgraph creditStage["Credit assessment"]
    bureau["Pull credit bureau file"]
    bureau --> thin{"Thin file?"}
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
  income["Verify income"]
  compok -->|Yes| bureau
  sanctions -->|No| bureau
  altscore -->|Yes| income
  ltv -->|Yes| income
  score -->|Yes| income
  classDef screening fill:#ffc00029,stroke:#ffc000,stroke-width:2px
  classDef credit fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef affordability fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  class sanctions,compok screening
  class creditStage credit
  class income affordability
```

## Affordability detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
flowchart TD
  altscore["Alt score above 620?"]
  ltv["LTV under 80%?"]
  score["Bureau score above 680?"]
  subgraph affordabilityStage["Affordability"]
    income["Verify income"]
    income --> dti{"Debt-to-income under 40%?"}
    dti -->|No| reduce{"Lower amount fits DTI?"}
    reduce -->|No| declinedti(["Decline: affordability"])
    reduce -->|Yes| counter["Counter-offer lower amount"] --> accept{"Applicant accepts?"}
    accept -->|No| withdrawn(["Withdrawn"])
  end
  fraud["Fraud model flags?"]
  altscore -->|Yes| income
  ltv -->|Yes| income
  score -->|Yes| income
  accept -->|Yes| fraud
  dti -->|Yes| fraud
  classDef credit fill:#70dcff29,stroke:#70dcff,stroke-width:2px
  classDef affordability fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef approval fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  class altscore,ltv,score credit
  class affordabilityStage affordability
  class fraud approval
```

## Fraud, pricing and approval detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
flowchart TD
  accept["Applicant accepts?"]
  dti["Debt-to-income under 40%?"]
  subgraph approvalStage["Fraud, pricing and approval"]
    fraud{"Fraud model flags?"}
    fraud -->|Yes| manual["Manual fraud review"] --> fraudok{"Reviewer clears?"}
    fraudok -->|No| declinefraud(["Decline: fraud"])
    fraudok -->|Yes| pricing
    fraud -->|No| pricing["Risk-based pricing"]
    pricing --> large{"Amount above 50k?"}
    large -->|Yes| senior["Senior underwriter sign-off"] --> signed{"Signed off?"}
    signed -->|No| declinesenior(["Decline: underwriter"])
  end
  offer["Issue offer"]
  accept -->|Yes| fraud
  dti -->|Yes| fraud
  signed -->|Yes| offer
  large -->|No| offer
  classDef affordability fill:#ffb2c929,stroke:#ffb2c9,stroke-width:2px
  classDef approval fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  classDef offer fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  class accept,dti affordability
  class approvalStage approval
  class offer offer
```

## Offer and disbursement detail

```mermaid
---
config:
  themeVariables:
    dropShadow: none
    nodeShadow: false
    useGradient: false
  look: neo
  layout: elk
  fontFamily: "\"Outfit\", system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif"
---
flowchart TD
  signed["Signed off?"]
  large["Amount above 50k?"]
  subgraph offerStage["Offer and disbursement"]
    offer["Issue offer"]
    offer --> esign{"E-signed within 30 days?"}
    esign -->|No| expired(["Offer expired"])
    esign -->|Yes| disburse(["Disburse funds"])
  end
  signed -->|Yes| offer
  large -->|No| offer
  classDef approval fill:#92e56f29,stroke:#92e56f,stroke-width:2px
  classDef offer fill:#bbc8ff29,stroke:#bbc8ff,stroke-width:2px
  class signed,large approval
  class offerStage offer
```
