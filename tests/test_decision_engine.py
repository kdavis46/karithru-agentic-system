from models import Order, OrderItem
from decision_engine import evaluate_order


def make_order(total_value=10000, sku="SKU-123", qty=1):
    return Order(
        order_id="TEST-001",
        customer_email="test@example.com",
        items=[OrderItem(sku, qty)],
        total_value=total_value,
        raw_email_id="EMAIL-TEST"
    )


def make_customer(active=True, avg_order_value=10000):
    return {
        "active": active,
        "avg_order_value": avg_order_value
    }


def make_inventory(available=True):
    if available:
        return {"SKU-123": 100}
    return {"SKU-123": 0}


def test_happy_path_order_approved():
    order = make_order()
    customer = make_customer()
    inventory = make_inventory()

    decision = evaluate_order(order, customer, inventory)

    assert decision == "APPROVE"


def test_customer_invalid_escalation():
    order = make_order()
    customer = make_customer(active=False)
    inventory = make_inventory()

    decision = evaluate_order(order, customer, inventory)

    assert decision == "ESCALATE_CUSTOMER"


def test_inventory_unavailable_escalation():
    order = make_order()
    customer = make_customer()
    inventory = make_inventory(available=False)

    decision = evaluate_order(order, customer, inventory)

    assert decision == "ESCALATE_INVENTORY"


def test_high_value_order_escalation():
    order = make_order(total_value=300000)
    customer = make_customer(avg_order_value=20000)
    inventory = make_inventory()

    decision = evaluate_order(order, customer, inventory)

    assert decision == "ESCALATE_RISK"


def test_anomalous_order_value_escalation():
    order = make_order(total_value=50000)
    customer = make_customer(avg_order_value=10000)
    inventory = make_inventory()

    decision = evaluate_order(order, customer, inventory)

    assert decision == "ESCALATE_RISK"



def test_repeated_sku_exceeds_stock():
    order = make_order(qty=60)
    order.items.append(OrderItem("SKU-123", 60))
    assert evaluate_order(order, make_customer(), make_inventory()) == "ESCALATE_INVENTORY"


def test_exact_stock_and_multiple_skus():
    order = make_order(qty=60)
    order.items.extend([OrderItem("SKU-123", 40), OrderItem("B", 5)])
    assert evaluate_order(order, make_customer(), {"SKU-123": 100, "B": 5}) == "APPROVE"


def test_invalid_quantity_cannot_offset_demand():
    for qty in [0, -20, 1.2, True]:
        order = make_order(qty=qty)
        order.items.append(OrderItem("SKU-123", 100))
        assert evaluate_order(order, make_customer(), make_inventory()) == "ESCALATE_INVENTORY"


def test_empty_order():
    order = make_order()
    order.items.clear()
    assert evaluate_order(order, make_customer(), {}) == "ESCALATE_INVENTORY"


def test_threshold_boundaries():
    customer = make_customer(avg_order_value=100000)
    assert evaluate_order(make_order(250000), customer, make_inventory()) == "ESCALATE_RISK"
    assert evaluate_order(make_order(30000), make_customer(), make_inventory()) == "APPROVE"


def test_customer_review_precedes_inventory():
    assert evaluate_order(make_order(qty=0), make_customer(False), {}) == "ESCALATE_CUSTOMER"
