# Loan underwriting decisions

The original scores 65 from 41 nodes and 48 edges.
Dashed borders mark decisions or actions shown in full in another phase.

## Overview

```mermaid
---
config:
  theme: base
  htmlLabels: true
  themeVariables:
    primaryTextColor: "#1c1a20"
    textColor: "#1c1a20"
    edgeLabelBackground: "#faf8f9"
    lineColor: "#898788"
---
flowchart LR
  stage_screening["Identity and sanctions"]
  stage_credit["Credit and collateral"]
  stage_verification["Affordability and fraud"]
  stage_offer["Pricing and offer"]
  stage_screening --> stage_credit
  stage_credit --> stage_verification
  stage_verification --> stage_offer
  style stage_screening fill:#c3affd,stroke:#7d68a4,color:#1c1a20,stroke-width:2px
  style stage_credit fill:#e9b26a,stroke:#946c2d,color:#1c1a20,stroke-width:2px
  style stage_verification fill:#58d1e5,stroke:#148396,color:#1c1a20,stroke-width:2px
  style stage_offer fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20,stroke-width:2px
```

<details markdown="1">
<summary>Identity and sanctions</summary>

```mermaid
---
config:
  theme: base
  htmlLabels: true
  themeVariables:
    primaryTextColor: "#1c1a20"
    textColor: "#1c1a20"
    edgeLabelBackground: "#faf8f9"
    lineColor: "#898788"
---
flowchart TD
  subgraph phase_screening["Identity and sanctions"]
    start(["Application received"])
    kyc{"Identity verified?"}
    kycdoc["Request ID documents"]
    kycwait{"Documents within 14 days?"}
    declinekyc(["Decline: identity"])
    sanctions{"Sanctions list hit?"}
    compliance["Refer to compliance"]
    compok{"Compliance clears?"}
    declinesan(["Decline: sanctions"])
  end
  bureau["Pull credit bureau file"]
  start --> kyc
  kyc -->|No| kycdoc
  kycdoc --> kycwait
  kycwait -->|No| declinekyc
  kycwait -->|Yes| kyc
  kyc -->|Yes| sanctions
  sanctions -->|Yes| compliance
  compliance --> compok
  compok -->|No| declinesan
  compok -->|Yes| bureau
  sanctions -->|No| bureau
  style phase_screening fill:#f1ecfa,stroke:#7d68a4,color:#1c1a20,stroke-width:2px
  classDef screening fill:#c3affd,stroke:#7d68a4,color:#1c1a20,stroke-width:2px
  class start,kyc,kycdoc,kycwait,declinekyc,sanctions,compliance,compok,declinesan screening
  style bureau fill:#f7ede2,stroke:#946c2d,color:#1c1a20,stroke-width:2px,stroke-dasharray:5 3
```

</details>

<details markdown="1">
<summary>Credit and collateral</summary>

```mermaid
---
config:
  theme: base
  htmlLabels: true
  themeVariables:
    primaryTextColor: "#1c1a20"
    textColor: "#1c1a20"
    edgeLabelBackground: "#faf8f9"
    lineColor: "#898788"
---
flowchart TD
  subgraph phase_credit["Credit and collateral"]
    bureau["Pull credit bureau file"]
    thin{"Thin file?"}
    alt["Score with open banking data"]
    altscore{"Alt score above 620?"}
    declinethin(["Decline: insufficient history"])
    score{"Bureau score above 680?"}
    score2{"Score above 600?"}
    declinescore(["Decline: credit score"])
    secured{"Offer secured product?"}
    collat["Collateral valuation"]
    ltv{"LTV under 80%?"}
    declineltv(["Decline: collateral"])
  end
  compok["Compliance clears?"]
  sanctions["Sanctions list hit?"]
  income["Verify income"]
  compok -->|Yes| bureau
  sanctions -->|No| bureau
  bureau --> thin
  thin -->|Yes| alt
  alt --> altscore
  altscore -->|No| declinethin
  altscore -->|Yes| income
  thin -->|No| score
  score -->|No| score2
  score2 -->|No| declinescore
  score2 -->|Yes| secured
  secured -->|Yes| collat
  collat --> ltv
  ltv -->|No| declineltv
  ltv -->|Yes| income
  secured -->|No| declinescore
  score -->|Yes| income
  style phase_credit fill:#f7ede2,stroke:#946c2d,color:#1c1a20,stroke-width:2px
  classDef credit fill:#e9b26a,stroke:#946c2d,color:#1c1a20,stroke-width:2px
  class bureau,thin,alt,altscore,declinethin,score,score2,declinescore,secured,collat,ltv,declineltv credit
  style compok fill:#f1ecfa,stroke:#7d68a4,color:#1c1a20,stroke-width:2px,stroke-dasharray:5 3
  style sanctions fill:#f1ecfa,stroke:#7d68a4,color:#1c1a20,stroke-width:2px,stroke-dasharray:5 3
  style income fill:#e0f2f6,stroke:#148396,color:#1c1a20,stroke-width:2px,stroke-dasharray:5 3
```

</details>

<details markdown="1">
<summary>Affordability and fraud</summary>

```mermaid
---
config:
  theme: base
  htmlLabels: true
  themeVariables:
    primaryTextColor: "#1c1a20"
    textColor: "#1c1a20"
    edgeLabelBackground: "#faf8f9"
    lineColor: "#898788"
---
flowchart TD
  subgraph phase_verification["Affordability and fraud"]
    income["Verify income"]
    dti{"Debt-to-income under 40%?"}
    reduce{"Lower amount fits DTI?"}
    declinedti(["Decline: affordability"])
    counter["Counter-offer lower amount"]
    accept{"Applicant accepts?"}
    withdrawn(["Withdrawn"])
    fraud{"Fraud model flags?"}
    manual["Manual fraud review"]
    fraudok{"Reviewer clears?"}
    declinefraud(["Decline: fraud"])
  end
  altscore["Alt score above 620?"]
  ltv["LTV under 80%?"]
  score["Bureau score above 680?"]
  pricing["Risk-based pricing"]
  altscore -->|Yes| income
  ltv -->|Yes| income
  score -->|Yes| income
  income --> dti
  dti -->|No| reduce
  reduce -->|No| declinedti
  reduce -->|Yes| counter
  counter --> accept
  accept -->|No| withdrawn
  accept -->|Yes| fraud
  dti -->|Yes| fraud
  fraud -->|Yes| manual
  manual --> fraudok
  fraudok -->|No| declinefraud
  fraudok -->|Yes| pricing
  fraud -->|No| pricing
  style phase_verification fill:#e0f2f6,stroke:#148396,color:#1c1a20,stroke-width:2px
  classDef verification fill:#58d1e5,stroke:#148396,color:#1c1a20,stroke-width:2px
  class income,dti,reduce,declinedti,counter,accept,withdrawn,fraud,manual,fraudok,declinefraud verification
  style altscore fill:#f7ede2,stroke:#946c2d,color:#1c1a20,stroke-width:2px,stroke-dasharray:5 3
  style ltv fill:#f7ede2,stroke:#946c2d,color:#1c1a20,stroke-width:2px,stroke-dasharray:5 3
  style score fill:#f7ede2,stroke:#946c2d,color:#1c1a20,stroke-width:2px,stroke-dasharray:5 3
  style pricing fill:#f9eaf2,stroke:#9e5c7c,color:#1c1a20,stroke-width:2px,stroke-dasharray:5 3
```

</details>

<details markdown="1">
<summary>Pricing and offer</summary>

```mermaid
---
config:
  theme: base
  htmlLabels: true
  themeVariables:
    primaryTextColor: "#1c1a20"
    textColor: "#1c1a20"
    edgeLabelBackground: "#faf8f9"
    lineColor: "#898788"
---
flowchart TD
  subgraph phase_offer["Pricing and offer"]
    pricing["Risk-based pricing"]
    large{"Amount above 50k?"}
    senior["Senior underwriter sign-off"]
    signed{"Signed off?"}
    declinesenior(["Decline: underwriter"])
    offer["Issue offer"]
    esign{"E-signed within 30 days?"}
    expired(["Offer expired"])
    disburse(["Disburse funds"])
  end
  fraudok["Reviewer clears?"]
  fraud["Fraud model flags?"]
  fraudok -->|Yes| pricing
  fraud -->|No| pricing
  pricing --> large
  large -->|Yes| senior
  senior --> signed
  signed -->|No| declinesenior
  signed -->|Yes| offer
  large -->|No| offer
  offer --> esign
  esign -->|No| expired
  esign -->|Yes| disburse
  style phase_offer fill:#f9eaf2,stroke:#9e5c7c,color:#1c1a20,stroke-width:2px
  classDef offer fill:#f2a0cb,stroke:#9e5c7c,color:#1c1a20,stroke-width:2px
  class pricing,large,senior,signed,declinesenior,offer,esign,expired,disburse offer
  style fraudok fill:#e0f2f6,stroke:#148396,color:#1c1a20,stroke-width:2px,stroke-dasharray:5 3
  style fraud fill:#e0f2f6,stroke:#148396,color:#1c1a20,stroke-width:2px,stroke-dasharray:5 3
```

</details>
