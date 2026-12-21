# KarithruAI | Order fulfillment decisions

**[Karl Davis · Project portfolio](https://github.com/kdavis46)**  
[Zayis Lead Finder](https://github.com/kdavis46/zayis-lead-finder) · [Ellie Receptionist](https://github.com/kdavis46/ellie-receptionist) · [AI Research Workflow](https://github.com/kdavis46/ai-research-workflow) · [n8n Waitlist](https://github.com/kdavis46/n8n-waitlist-automation) · [Zayis Business Tools](https://github.com/kdavis46/zayis-business-tools)

[Decision engine](decision_engine.py) · [Tests](tests/test_decision_engine.py) · [Application flow](app.py)

Which hardware orders can proceed automatically, and which need a person? This Python prototype checks customer status, available stock and order value before selecting an action. The core is deterministic. An operator can trace the outcome to a specific condition.

## Decision order

| First matching condition | Result |
| --- | --- |
| Inactive customer | ESCALATE_CUSTOMER |
| Insufficient inventory for an item | ESCALATE_INVENTORY |
| Value at least 250,000 or greater than three times the customer's average | ESCALATE_RISK |
| All checks pass | APPROVE |

Thresholds live in [config.py](config.py). The order matters. An inactive customer with a large order reaches customer review first.

## Run the decision tests

From the repository root with Python 3 and pytest installed, run `python -m pytest -q tests/test_decision_engine.py`. The tests use sample orders and inventory. They cover approval, inactive customers, insufficient inventory, high value and unusual value. They require no live CRM credentials.

## Before deployment

The five-minute processing target, 99.8% accuracy, 95% customer satisfaction and 60% cost reduction are design goals. A pilot would need measured baselines, exception reviews and timing data. Test repeated SKUs, nonpositive quantities, duplicate requests and inventory changes between evaluation and fulfillment before enabling live actions.

Copyright © 2025 Zayis LLC. Apache License 2.0.
