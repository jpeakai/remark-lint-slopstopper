# Order storage relationships

Family detector: `er`.

```mermaid
---
config: {"themeVariables":{"dropShadow":"none","nodeShadow":false,"useGradient":false},"look":"neo","layout":"elk","fontFamily":"\"Fira Sans\", -apple-system, BlinkMacSystemFont, \"Segoe UI\", Roboto, sans-serif"}
---
erDiagram
  CUSTOMER ||--o{ ORDER : places
  ORDER ||--|{ ORDER_LINE : contains
  PRODUCT ||--o{ ORDER_LINE : identifies
  ORDER ||--o| PAYMENT : settles
  CUSTOMER {
    string customer_id PK
    string email
  }
  ORDER {
    string order_id PK
    string customer_id FK
  }
  ORDER_LINE {
    string order_id FK
    string sku FK
    int quantity
  }
  PRODUCT {
    string sku PK
  }
  PAYMENT {
    string payment_id PK
    string order_id FK
  }
  style CUSTOMER fill:#c3affd29,stroke:#c3affd,stroke-width:2px
  style ORDER fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style ORDER_LINE fill:#e9b26a29,stroke:#e9b26a,stroke-width:2px
  style PRODUCT fill:#58d1e529,stroke:#58d1e5,stroke-width:2px
  style PAYMENT fill:#f2a0cb29,stroke:#f2a0cb,stroke-width:2px
```
