from collections import Counter

from config import HIGH_VALUE_THRESHOLD, ANOMALY_MULTIPLIER


def evaluate_order(order, customer, inventory_snapshot):
    if not customer["active"]:
        return "ESCALATE_CUSTOMER"

    if not order.items:
        return "ESCALATE_INVENTORY"

    requested = Counter()
    for item in order.items:
        if type(item.quantity) is not int or item.quantity <= 0:
            return "ESCALATE_INVENTORY"
        requested[item.sku] += item.quantity

    for sku, quantity in requested.items():
        if inventory_snapshot.get(sku, 0) < quantity:
            return "ESCALATE_INVENTORY"

    if (order.total_value >= HIGH_VALUE_THRESHOLD
            or order.total_value > customer["avg_order_value"] * ANOMALY_MULTIPLIER):
        return "ESCALATE_RISK"

    return "APPROVE"
