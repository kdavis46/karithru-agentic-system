# KarithruAI | Order fulfillment decisions

[Decision engine](decision_engine.py) · [Tests](tests/test_decision_engine.py) · [Application flow](app.py)

Which hardware orders can proceed automatically, and which need a person? This Python prototype checks customer status, available stock and order value before selecting an action. The core is deterministic. An operator can trace the outcome to a specific condition.

## Decision order

| First matching condition | Result |
| --- | --- |
| Inactive customer | ESCALATE_CUSTOMER |
| Empty order, invalid quantity or combined demand above stock for any SKU | ESCALATE_INVENTORY |
| Value at least 250,000 or greater than three times the customer's average | ESCALATE_RISK |
| All checks pass | APPROVE |

Thresholds live in [config.py](config.py). The order matters. An inactive customer with a large order reaches customer review first.

## Run the decision tests

From the repository root with Python 3 and pytest installed, run `python -m pytest -q tests/test_decision_engine.py`. The tests use sample orders and inventory. They cover approval, inactive customers, insufficient inventory, high value and unusual value. They also check decision priority, threshold boundaries and repeated products. Two lines of 60 units against 100 available now trigger inventory review. No live CRM credentials are needed.

```mermaid
flowchart TD
    A{Active customer?} -->|No| B[Customer review]
    A -->|Yes| C[Sum quantities by SKU]
    C --> D{Valid items and enough stock?}
    D -->|No| E[Inventory review]
    D -->|Yes| F{High or unusual value?}
    F -->|Yes| G[Risk review]
    F -->|No| H[Approve]
```

## Before deployment

The five-minute processing target, 99.8% accuracy, 95% customer satisfaction and 60% cost reduction are design goals. A pilot would need measured baselines, exception reviews and timing data. Test duplicate requests and inventory changes between evaluation and fulfillment before enabling live actions.

Copyright © 2025 Zayis LLC. Apache License 2.0.
