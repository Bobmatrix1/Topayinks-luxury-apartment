"""Authoritative server-side pricing. Client-supplied amounts are never accepted."""
from __future__ import annotations

from datetime import date, timedelta
from typing import Any, Dict, List

from app.db.store import Store


def nightly_rate(apartment: dict, night: date, settings: dict) -> tuple[float, str]:
    for seasonal in apartment.get("seasonal_rates") or []:
        start = date.fromisoformat(str(seasonal["start"]))
        end = date.fromisoformat(str(seasonal["end"]))
        if start <= night <= end and seasonal.get("price"):
            return float(seasonal["price"]), "Seasonal rate"

    weekend_days = settings.get("weekend_days") or [4, 5]
    if night.weekday() in weekend_days:
        if apartment.get("weekend_price"):
            return float(apartment["weekend_price"]), "Weekend rate"
        return float(apartment["base_price"]) * float(settings.get("weekend_multiplier", 1.0)), "Weekend rate"
    return float(apartment["base_price"]), "Standard rate"


def calculate_quote(store: Store, apartment: dict, check_in: date, check_out: date) -> Dict[str, Any]:
    settings = store.get("site_settings", "site_settings") or {}
    nights = (check_out - check_in).days
    lines: List[Dict[str, Any]] = []
    subtotal = 0.0

    for offset in range(nights):
        night = check_in + timedelta(days=offset)
        amount, label = nightly_rate(apartment, night, settings)
        amount = round(amount, 2)
        subtotal += amount
        lines.append({"date": night.isoformat(), "label": label, "amount": amount})

    discounts = settings.get("long_stay_discounts") or {"7": 10, "14": 15, "30": 20}
    discount_percent = 0
    for threshold in sorted((int(k) for k in discounts.keys()), reverse=True):
        if nights >= threshold:
            discount_percent = float(discounts[str(threshold)])
            break
    discount_amount = round(subtotal * discount_percent / 100, 2)
    service_fee = round(subtotal * float(settings.get("service_fee_percent", 0)) / 100, 2)
    total = round(subtotal - discount_amount + service_fee, 2)

    payment_mode = settings.get("payment_mode", "full")
    if payment_mode == "deposit":
        amount_due_now = round(total * float(settings.get("deposit_percent", 50)) / 100, 2)
    else:
        amount_due_now = total
    balance_due = round(total - amount_due_now, 2)

    return {
        "apartment_id": apartment["id"],
        "check_in": check_in.isoformat(),
        "check_out": check_out.isoformat(),
        "nights": nights,
        "lines": lines,
        "subtotal": subtotal,
        "discount_percent": discount_percent,
        "discount_amount": discount_amount,
        "service_fee": service_fee,
        "total": total,
        "amount_due_now": amount_due_now,
        "balance_due": balance_due,
        "payment_mode": payment_mode,
        "currency": "NGN",
    }
