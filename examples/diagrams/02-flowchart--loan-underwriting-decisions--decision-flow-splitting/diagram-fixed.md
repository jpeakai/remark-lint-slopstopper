# Loan underwriting decisions

The original flow scored VCS 65 from 41 nodes and 48 edges, above the detail budget of 60.
It is split by underwriting stage: one overview of the seven stages, then one detail per stage.
Each stage keeps one color in every view.
Dashed nodes are boundary stubs that name a step in another stage.
Dark nodes are the outcomes that end an application.

## Overview of the underwriting stages

Every edge between two stages appears here, labelled with the answer that leads on.

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
---
flowchart TD
  linkStyle default stroke:#767676,stroke-width:2px,color:#1a1818
  identity["Intake and identity"]
  sanctionsStage["Sanctions screening"]
  credit["Credit assessment"]
  affordability["Affordability"]
  fraudStage["Fraud review"]
  approval["Pricing and approval"]
  offerStage["Offer and funding"]
  identity -->|"Verified"| sanctionsStage
  sanctionsStage -->|"No hit"| credit
  sanctionsStage -->|"Cleared"| credit
  credit -->|"Above 680"| affordability
  credit -->|"Alt above 620"| affordability
  credit -->|"LTV under 80%"| affordability
  affordability -->|"DTI under 40%"| fraudStage
  affordability -->|"Counter accepted"| fraudStage
  fraudStage -->|"Not flagged"| approval
  fraudStage -->|"Cleared"| approval
  approval -->|"50k or less"| offerStage
  approval -->|"Signed off"| offerStage
  style identity fill:#ffc000,stroke:#7b6100,stroke-width:2px,color:#1a1818
  style sanctionsStage fill:#70dcff,stroke:#2c6d86,stroke-width:2px,color:#1a1818
  style credit fill:#ffb2c9,stroke:#84545f,stroke-width:2px,color:#1a1818
  style affordability fill:#92e56f,stroke:#357531,stroke-width:2px,color:#1a1818
  style fraudStage fill:#bbc8ff,stroke:#5d6183,stroke-width:2px,color:#1a1818
  style approval fill:#ffb98f,stroke:#825a3c,stroke-width:2px,color:#1a1818
  style offerStage fill:#00e9e0,stroke:#007374,stroke-width:2px,color:#1a1818
```

## Intake and identity

An application starts here and passes on once identity is verified.

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
---
flowchart TD
  linkStyle default stroke:#767676,stroke-width:2px,color:#1a1818
  subgraph identityGroup["Intake and identity"]
    start(["Application received"]) --> kyc{"Identity verified?"}
    kyc -->|No| kycdoc["Request ID documents"] --> kycwait{"Documents within 14 days?"}
    kycwait -->|No| declinekyc(["Decline: identity"])
    kycwait -->|Yes| kyc
  end
  sanctions(["Sanctions list hit? (in Sanctions screening)"])
  kyc -->|Yes| sanctions
  classDef step fill:#ffc000,stroke:#7b6100,stroke-width:2px,color:#1a1818
  classDef outcome fill:#614e00,stroke:#7b6100,stroke-width:2px,color:#ffffff
  classDef stub fill:#e8f9ff,stroke:#2c6d86,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  class start,kyc,kycdoc,kycwait step
  class declinekyc outcome
  class sanctions stub
  style identityGroup fill:#fff5d6,stroke:#7b6100,stroke-width:2px,color:#1a1818
```

## Sanctions screening

A sanctions hit goes to compliance, and a clear result continues to the credit bureau.

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
---
flowchart TD
  linkStyle default stroke:#767676,stroke-width:2px,color:#1a1818
  kyc(["Identity verified? (in Intake and identity)"])
  subgraph sanctionsGroup["Sanctions screening"]
    sanctions{"Sanctions list hit?"}
    sanctions -->|Yes| compliance["Refer to compliance"] --> compok{"Compliance clears?"}
    compok -->|No| declinesan(["Decline: sanctions"])
  end
  bureau(["Pull credit bureau file (in Credit assessment)"])
  kyc -->|Yes| sanctions
  compok -->|Yes| bureau
  sanctions -->|No| bureau
  classDef step fill:#70dcff,stroke:#2c6d86,stroke-width:2px,color:#1a1818
  classDef outcome fill:#26576b,stroke:#2c6d86,stroke-width:2px,color:#ffffff
  classDef stubIdentity fill:#fff5d6,stroke:#7b6100,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  classDef stubCredit fill:#fff3f6,stroke:#84545f,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  class sanctions,compliance,compok step
  class declinesan outcome
  class kyc stubIdentity
  class bureau stubCredit
  style sanctionsGroup fill:#e8f9ff,stroke:#2c6d86,stroke-width:2px,color:#1a1818
```

## Credit assessment

A thin file is scored with open banking data, and a low bureau score can still pass through a secured product.

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
---
flowchart TD
  linkStyle default stroke:#767676,stroke-width:2px,color:#1a1818
  sanctions(["Sanctions list hit? (in Sanctions screening)"])
  compok(["Compliance clears? (in Sanctions screening)"])
  subgraph creditGroup["Credit assessment"]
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
  income(["Verify income (in Affordability)"])
  compok -->|Yes| bureau
  sanctions -->|No| bureau
  altscore -->|Yes| income
  ltv -->|Yes| income
  score -->|Yes| income
  classDef step fill:#ffb2c9,stroke:#84545f,stroke-width:2px,color:#1a1818
  classDef outcome fill:#69444b,stroke:#84545f,stroke-width:2px,color:#ffffff
  classDef stubSanctions fill:#e8f9ff,stroke:#2c6d86,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  classDef stubAffordability fill:#eefbe8,stroke:#357531,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  class bureau,thin,alt,altscore,score,score2,secured,collat,ltv step
  class declinethin,declinescore,declineltv outcome
  class sanctions,compok stubSanctions
  class income stubAffordability
  style creditGroup fill:#fff3f6,stroke:#84545f,stroke-width:2px,color:#1a1818
```

## Affordability

Income is verified against a 40% debt-to-income limit, with a lower counter-offer when the full amount does not fit.

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
---
flowchart TD
  linkStyle default stroke:#767676,stroke-width:2px,color:#1a1818
  altscore(["Alt score above 620? (in Credit assessment)"])
  ltv(["LTV under 80%? (in Credit assessment)"])
  score(["Bureau score above 680? (in Credit assessment)"])
  subgraph affordabilityGroup["Affordability"]
    income["Verify income"]
    income --> dti{"Debt-to-income under 40%?"}
    dti -->|No| reduce{"Lower amount fits DTI?"}
    reduce -->|No| declinedti(["Decline: affordability"])
    reduce -->|Yes| counter["Counter-offer lower amount"] --> accept{"Applicant accepts?"}
    accept -->|No| withdrawn(["Withdrawn"])
  end
  fraud(["Fraud model flags? (in Fraud review)"])
  altscore -->|Yes| income
  ltv -->|Yes| income
  score -->|Yes| income
  accept -->|Yes| fraud
  dti -->|Yes| fraud
  classDef step fill:#92e56f,stroke:#357531,stroke-width:2px,color:#1a1818
  classDef outcome fill:#295e2b,stroke:#357531,stroke-width:2px,color:#ffffff
  classDef stubCredit fill:#fff3f6,stroke:#84545f,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  classDef stubFraud fill:#f4f6ff,stroke:#5d6183,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  class income,dti,reduce,counter,accept step
  class declinedti,withdrawn outcome
  class altscore,ltv,score stubCredit
  class fraud stubFraud
  style affordabilityGroup fill:#eefbe8,stroke:#357531,stroke-width:2px,color:#1a1818
```

## Fraud review

A fraud flag sends the application to a reviewer before pricing.

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
---
flowchart TD
  linkStyle default stroke:#767676,stroke-width:2px,color:#1a1818
  accept(["Applicant accepts? (in Affordability)"])
  dti(["Debt-to-income under 40%? (in Affordability)"])
  subgraph fraudGroup["Fraud review"]
    fraud{"Fraud model flags?"}
    fraud -->|Yes| manual["Manual fraud review"] --> fraudok{"Reviewer clears?"}
    fraudok -->|No| declinefraud(["Decline: fraud"])
  end
  pricing(["Risk-based pricing (in Pricing and approval)"])
  accept -->|Yes| fraud
  dti -->|Yes| fraud
  fraudok -->|Yes| pricing
  fraud -->|No| pricing
  classDef step fill:#bbc8ff,stroke:#5d6183,stroke-width:2px,color:#1a1818
  classDef outcome fill:#4b4d68,stroke:#5d6183,stroke-width:2px,color:#ffffff
  classDef stubAffordability fill:#eefbe8,stroke:#357531,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  classDef stubApproval fill:#fff4ed,stroke:#825a3c,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  class fraud,manual,fraudok step
  class declinefraud outcome
  class accept,dti stubAffordability
  class pricing stubApproval
  style fraudGroup fill:#f4f6ff,stroke:#5d6183,stroke-width:2px,color:#1a1818
```

## Pricing and approval

Amounts above 50k need a senior underwriter to sign off before an offer is issued.

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
---
flowchart TD
  linkStyle default stroke:#767676,stroke-width:2px,color:#1a1818
  fraudok(["Reviewer clears? (in Fraud review)"])
  fraud(["Fraud model flags? (in Fraud review)"])
  subgraph approvalGroup["Pricing and approval"]
    pricing["Risk-based pricing"]
    pricing --> large{"Amount above 50k?"}
    large -->|Yes| senior["Senior underwriter sign-off"] --> signed{"Signed off?"}
    signed -->|No| declinesenior(["Decline: underwriter"])
  end
  offer(["Issue offer (in Offer and funding)"])
  fraudok -->|Yes| pricing
  fraud -->|No| pricing
  signed -->|Yes| offer
  large -->|No| offer
  classDef step fill:#ffb98f,stroke:#825a3c,stroke-width:2px,color:#1a1818
  classDef outcome fill:#674830,stroke:#825a3c,stroke-width:2px,color:#ffffff
  classDef stubFraud fill:#f4f6ff,stroke:#5d6183,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  classDef stubOffer fill:#d6fbfa,stroke:#007374,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  class pricing,large,senior,signed step
  class declinesenior outcome
  class fraudok,fraud stubFraud
  class offer stubOffer
  style approvalGroup fill:#fff4ed,stroke:#825a3c,stroke-width:2px,color:#1a1818
```

## Offer and funding

Funds are disbursed only when the offer is e-signed within 30 days.

```mermaid
---
config:
  themeVariables:
    edgeLabelBackground: '#f1f5f9'
---
flowchart TD
  linkStyle default stroke:#767676,stroke-width:2px,color:#1a1818
  signed(["Signed off? (in Pricing and approval)"])
  large(["Amount above 50k? (in Pricing and approval)"])
  subgraph offerGroup["Offer and funding"]
    offer["Issue offer"]
    offer --> esign{"E-signed within 30 days?"}
    esign -->|No| expired(["Offer expired"])
    esign -->|Yes| disburse(["Disburse funds"])
  end
  signed -->|Yes| offer
  large -->|No| offer
  classDef step fill:#00e9e0,stroke:#007374,stroke-width:2px,color:#1a1818
  classDef outcome fill:#005c5e,stroke:#007374,stroke-width:2px,color:#ffffff
  classDef stubApproval fill:#fff4ed,stroke:#825a3c,stroke-width:2px,stroke-dasharray:4,color:#1a1818
  class offer,esign step
  class expired,disburse outcome
  class signed,large stubApproval
  style offerGroup fill:#d6fbfa,stroke:#007374,stroke-width:2px,color:#1a1818
```
