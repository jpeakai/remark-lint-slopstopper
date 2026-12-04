# Loan underwriting decisions

Family detector: `flowchart`.

The decision flow splits into five underwriting stages.
The overview comes first, then one detail per stage in the same order.
Each stage keeps its hue in every view.
A dashed node is a boundary stub for a step in another stage.
A red outline marks an outcome that ends the application without funds.

## Overview of the underwriting stages

Each stage folds to one node, which lists the outcomes that end the application there.

```mermaid
---
config:
  theme: base
  look: neo
  layout: elk
  themeVariables:
    background: '#ffffff'
    primaryColor: '#fff5d6'
    mainBkg: '#fff5d6'
    nodeBkg: '#fff5d6'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    titleColor: '#1a1818'
    labelTextColor: '#1a1818'
    primaryBorderColor: '#ac8000'
    nodeBorder: '#ac8000'
    lineColor: '#878787'
    arrowheadColor: '#878787'
    edgeLabelBackground: '#ffffff'
    labelBackground: '#ffffff'
    clusterBkg: '#f3f3f3'
    clusterBorder: '#878787'
---
flowchart TD
  screening["`**Identity and sanctions screening**
  Ends: identity or sanctions decline`"]
  credit["`**Credit assessment**
  Ends: insufficient history, credit score
  or collateral decline`"]
  affordability["`**Affordability**
  Ends: affordability decline or withdrawn`"]
  fraudpricing["`**Fraud review and pricing**
  Ends: fraud decline`"]
  approval["`**Approval and offer**
  Ends: underwriter decline, offer expired
  or funds disbursed`"]

  screening -->|"Cleared"| credit
  credit -->|"Creditworthy"| affordability
  affordability -->|"Affordable"| fraudpricing
  fraudpricing -->|"Priced"| approval

  classDef screening fill:#ffc000,stroke:#9b7800,stroke-width:2px,color:#1a1818
  classDef credit fill:#70dcff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  classDef affordability fill:#ffb2c9,stroke:#a66979,stroke-width:2px,color:#1a1818
  classDef fraudpricing fill:#92e56f,stroke:#459238,stroke-width:2px,color:#1a1818
  classDef approval fill:#bbc8ff,stroke:#747aa5,stroke-width:2px,color:#1a1818
  class screening screening
  class credit credit
  class affordability affordability
  class fraudpricing fraudpricing
  class approval approval
```

## Identity and sanctions screening

The application waits up to 14 days for identity documents, then passes sanctions screening to the credit bureau pull.

```mermaid
---
config:
  theme: base
  look: neo
  layout: elk
  themeVariables:
    background: '#ffffff'
    primaryColor: '#fff5d6'
    mainBkg: '#fff5d6'
    nodeBkg: '#fff5d6'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    titleColor: '#1a1818'
    labelTextColor: '#1a1818'
    primaryBorderColor: '#ac8000'
    nodeBorder: '#ac8000'
    lineColor: '#878787'
    arrowheadColor: '#878787'
    edgeLabelBackground: '#ffffff'
    labelBackground: '#ffffff'
    clusterBkg: '#f3f3f3'
    clusterBorder: '#878787'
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
  bureau("Pull credit bureau file<br/>(in Credit assessment)")
  compok -->|Yes| bureau
  sanctions -->|No| bureau

  classDef screening fill:#ffc000,stroke:#9b7800,stroke-width:2px,color:#1a1818
  classDef screeningEnd fill:#ffc000,stroke:#c33435,stroke-width:3px,color:#1a1818
  classDef screeningGroup fill:#fff5d6,stroke:#c39500,stroke-width:2px,color:#1a1818
  classDef creditStub fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,stroke-dasharray:5 4,color:#1a1818
  class start,kyc,kycdoc,kycwait,sanctions,compliance,compok screening
  class declinekyc,declinesan screeningEnd
  class screeningStage screeningGroup
  class bureau creditStub
```

## Credit assessment

Thin files score on open banking data, and lower bureau scores can still qualify through a secured product.

```mermaid
---
config:
  theme: base
  look: neo
  layout: elk
  themeVariables:
    background: '#ffffff'
    primaryColor: '#fff5d6'
    mainBkg: '#fff5d6'
    nodeBkg: '#fff5d6'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    titleColor: '#1a1818'
    labelTextColor: '#1a1818'
    primaryBorderColor: '#ac8000'
    nodeBorder: '#ac8000'
    lineColor: '#878787'
    arrowheadColor: '#878787'
    edgeLabelBackground: '#ffffff'
    labelBackground: '#ffffff'
    clusterBkg: '#f3f3f3'
    clusterBorder: '#878787'
---
flowchart TD
  sanctions("Sanctions list hit?<br/>(in Identity and sanctions screening)")
  compok("Compliance clears?<br/>(in Identity and sanctions screening)")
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
  income("Verify income<br/>(in Affordability)")
  compok -->|Yes| bureau
  sanctions -->|No| bureau
  altscore -->|Yes| income
  ltv -->|Yes| income
  score -->|Yes| income

  classDef credit fill:#70dcff,stroke:#3189a8,stroke-width:2px,color:#1a1818
  classDef creditEnd fill:#70dcff,stroke:#c33435,stroke-width:3px,color:#1a1818
  classDef creditGroup fill:#e8f9ff,stroke:#39abcf,stroke-width:2px,color:#1a1818
  classDef screeningStub fill:#fff5d6,stroke:#9b7800,stroke-width:2px,stroke-dasharray:5 4,color:#1a1818
  classDef affordabilityStub fill:#fff3f6,stroke:#a66979,stroke-width:2px,stroke-dasharray:5 4,color:#1a1818
  class bureau,thin,alt,altscore,score,score2,secured,collat,ltv credit
  class declinethin,declinescore,declineltv creditEnd
  class creditStage creditGroup
  class sanctions,compok screeningStub
  class income affordabilityStub
```

## Affordability

An application over the 40% debt-to-income limit can continue only through an accepted counter-offer.

```mermaid
---
config:
  theme: base
  look: neo
  layout: elk
  themeVariables:
    background: '#ffffff'
    primaryColor: '#fff5d6'
    mainBkg: '#fff5d6'
    nodeBkg: '#fff5d6'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    titleColor: '#1a1818'
    labelTextColor: '#1a1818'
    primaryBorderColor: '#ac8000'
    nodeBorder: '#ac8000'
    lineColor: '#878787'
    arrowheadColor: '#878787'
    edgeLabelBackground: '#ffffff'
    labelBackground: '#ffffff'
    clusterBkg: '#f3f3f3'
    clusterBorder: '#878787'
---
flowchart TD
  altscore("Alt score above 620?<br/>(in Credit assessment)")
  ltv("LTV under 80%?<br/>(in Credit assessment)")
  score("Bureau score above 680?<br/>(in Credit assessment)")
  subgraph affordabilityStage["Affordability"]
    income["Verify income"]
    income --> dti{"Debt-to-income under 40%?"}
    dti -->|No| reduce{"Lower amount fits DTI?"}
    reduce -->|No| declinedti(["Decline: affordability"])
    reduce -->|Yes| counter["Counter-offer lower amount"] --> accept{"Applicant accepts?"}
    accept -->|No| withdrawn(["Withdrawn"])
  end
  fraud("Fraud model flags?<br/>(in Fraud review and pricing)")
  altscore -->|Yes| income
  ltv -->|Yes| income
  score -->|Yes| income
  accept -->|Yes| fraud
  dti -->|Yes| fraud

  classDef affordability fill:#ffb2c9,stroke:#a66979,stroke-width:2px,color:#1a1818
  classDef affordabilityEnd fill:#ffb2c9,stroke:#c33435,stroke-width:3px,color:#1a1818
  classDef affordabilityGroup fill:#fff3f6,stroke:#ce8399,stroke-width:2px,color:#1a1818
  classDef creditStub fill:#e8f9ff,stroke:#3189a8,stroke-width:2px,stroke-dasharray:5 4,color:#1a1818
  classDef fraudpricingStub fill:#edfbe8,stroke:#459238,stroke-width:2px,stroke-dasharray:5 4,color:#1a1818
  class income,dti,reduce,counter,accept affordability
  class declinedti,withdrawn affordabilityEnd
  class affordabilityStage affordabilityGroup
  class altscore,ltv,score creditStub
  class fraud fraudpricingStub
```

## Fraud review and pricing

A flagged application needs a reviewer to clear it before risk-based pricing.

```mermaid
---
config:
  theme: base
  look: neo
  layout: elk
  themeVariables:
    background: '#ffffff'
    primaryColor: '#fff5d6'
    mainBkg: '#fff5d6'
    nodeBkg: '#fff5d6'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    titleColor: '#1a1818'
    labelTextColor: '#1a1818'
    primaryBorderColor: '#ac8000'
    nodeBorder: '#ac8000'
    lineColor: '#878787'
    arrowheadColor: '#878787'
    edgeLabelBackground: '#ffffff'
    labelBackground: '#ffffff'
    clusterBkg: '#f3f3f3'
    clusterBorder: '#878787'
---
flowchart TD
  accept("Applicant accepts?<br/>(in Affordability)")
  dti("Debt-to-income under 40%?<br/>(in Affordability)")
  subgraph fraudpricingStage["Fraud review and pricing"]
    fraud{"Fraud model flags?"}
    fraud -->|Yes| manual["Manual fraud review"] --> fraudok{"Reviewer clears?"}
    fraudok -->|No| declinefraud(["Decline: fraud"])
    fraudok -->|Yes| pricing
    fraud -->|No| pricing["Risk-based pricing"]
  end
  large("Amount above 50k?<br/>(in Approval and offer)")
  accept -->|Yes| fraud
  dti -->|Yes| fraud
  pricing --> large

  classDef fraudpricing fill:#92e56f,stroke:#459238,stroke-width:2px,color:#1a1818
  classDef fraudpricingEnd fill:#92e56f,stroke:#c33435,stroke-width:3px,color:#1a1818
  classDef fraudpricingGroup fill:#edfbe8,stroke:#5eb53f,stroke-width:2px,color:#1a1818
  classDef affordabilityStub fill:#fff3f6,stroke:#a66979,stroke-width:2px,stroke-dasharray:5 4,color:#1a1818
  classDef approvalStub fill:#f4f6ff,stroke:#747aa5,stroke-width:2px,stroke-dasharray:5 4,color:#1a1818
  class fraud,manual,fraudok,pricing fraudpricing
  class declinefraud fraudpricingEnd
  class fraudpricingStage fraudpricingGroup
  class accept,dti affordabilityStub
  class large approvalStub
```

## Approval and offer

Amounts above 50k need a senior underwriter's sign-off, and an offer expires unless e-signed within 30 days.

```mermaid
---
config:
  theme: base
  look: neo
  layout: elk
  themeVariables:
    background: '#ffffff'
    primaryColor: '#fff5d6'
    mainBkg: '#fff5d6'
    nodeBkg: '#fff5d6'
    primaryTextColor: '#1a1818'
    nodeTextColor: '#1a1818'
    textColor: '#1a1818'
    titleColor: '#1a1818'
    labelTextColor: '#1a1818'
    primaryBorderColor: '#ac8000'
    nodeBorder: '#ac8000'
    lineColor: '#878787'
    arrowheadColor: '#878787'
    edgeLabelBackground: '#ffffff'
    labelBackground: '#ffffff'
    clusterBkg: '#f3f3f3'
    clusterBorder: '#878787'
---
flowchart TD
  pricing("Risk-based pricing<br/>(in Fraud review and pricing)")
  subgraph approvalStage["Approval and offer"]
    large{"Amount above 50k?"}
    large -->|Yes| senior["Senior underwriter sign-off"] --> signed{"Signed off?"}
    signed -->|No| declinesenior(["Decline: underwriter"])
    signed -->|Yes| offer
    large -->|No| offer["Issue offer"]
    offer --> esign{"E-signed within 30 days?"}
    esign -->|No| expired(["Offer expired"])
    esign -->|Yes| disburse(["Disburse funds"])
  end
  pricing --> large

  classDef approval fill:#bbc8ff,stroke:#747aa5,stroke-width:2px,color:#1a1818
  classDef approvalEnd fill:#bbc8ff,stroke:#c33435,stroke-width:3px,color:#1a1818
  classDef approvalGroup fill:#f4f6ff,stroke:#8e99ce,stroke-width:2px,color:#1a1818
  classDef fraudpricingStub fill:#edfbe8,stroke:#459238,stroke-width:2px,stroke-dasharray:5 4,color:#1a1818
  class large,senior,signed,offer,esign,disburse approval
  class declinesenior,expired approvalEnd
  class approvalStage approvalGroup
  class pricing fraudpricingStub
```
