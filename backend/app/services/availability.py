"""Transactional inventory hold engine — prevents double bookings."""
from __future__ import annotations

from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from app.auth.security import utcnow_iso
from app.db.store import Store, Transaction


class AvailabilityConflict(Exception):
    def __init__(self, nights: List[str], message: str = "One or more nights are no longer available"):
        self.nights = nights
        super().__init__(message)


def night_keys(apartment_id: str, check_in: date, check_out: date) -> List[str]:
    return [f"{apartment_id}:{(check_in + timedelta(days=i)).isoformat()}" for i in range((check_out - check_in).days)]


def night_dates(check_in: date, check_out: date) -> List[str]:
    return [(check_in + timedelta(days=i)).isoformat() for i in range((check_out - check_in).days)]


def _parse_dt(value: str) -> datetime:
    return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(timezone.utc)


def blocked_nights_in_tx(tx: Transaction, apartment_id: str, check_in: date, check_out: date,
                         ignore_booking_id: Optional[str] = None, now: Optional[datetime] = None) -> List[str]:
    now = now or datetime.now(timezone.utc)
    keys = night_keys(apartment_id, check_in, check_out)
    blocked = []
    for key in keys:
        hold = tx.get("night_holds", key)
        if not hold:
            continue
        if hold.get("state") == "held" and hold.get("expires_at") and _parse_dt(hold["expires_at"]) <= now:
            continue  # expired hold does not block
        if ignore_booking_id and hold.get("booking_id") == ignore_booking_id:
            continue
        blocked.append(key.split(":")[1])
    return blocked


def create_hold_in_tx(tx: Transaction, apartment_id: str, booking_id: str, hold_id: str,
                      check_in: date, check_out: date, expires_at: str) -> None:
    """Must be called inside a transaction; raises AvailabilityConflict on overlap."""
    keys = night_keys(apartment_id, check_in, check_out)
    blocked = blocked_nights_in_tx(tx, apartment_id, check_in, check_out)
    if blocked:
        raise AvailabilityConflict(blocked)
    for key in keys:
        tx.set("night_holds", key, {
            "id": key,
            "apartment_id": apartment_id,
            "night": key.split(":")[1],
            "hold_id": hold_id,
            "booking_id": booking_id,
            "state": "held",
            "expires_at": expires_at,
            "created_at": utcnow_iso(),
        })
    tx.set("holds", hold_id, {
        "id": hold_id,
        "booking_id": booking_id,
        "apartment_id": apartment_id,
        "nights": night_dates(check_in, check_out),
        "expires_at": expires_at,
        "created_at": utcnow_iso(),
    })


def confirm_holds_in_tx(tx: Transaction, booking: dict) -> None:
    apt_id = booking["apartment_id"]
    booking_id = booking["id"]
    for night in booking.get("nights") or []:
        key = f"{apt_id}:{night}"
        hold = tx.get("night_holds", key)
        if hold and hold.get("booking_id") == booking_id:
            tx.set("night_holds", key, {**hold, "state": "confirmed", "expires_at": None})
    hold_doc = tx.get("holds", booking.get("hold_id", ""))
    if hold_doc:
        tx.delete("holds", hold_doc["id"])


def release_holds_in_tx(tx: Transaction, booking: dict) -> None:
    apt_id = booking["apartment_id"]
    booking_id = booking["id"]
    for night in booking.get("nights") or []:
        key = f"{apt_id}:{night}"
        hold = tx.get("night_holds", key)
        if hold and hold.get("booking_id") == booking_id:
            tx.delete("night_holds", key)
    if booking.get("hold_id"):
        tx.delete("holds", booking["hold_id"])


async def sweep_expired_holds(store: Store, on_expire=None) -> List[str]:
    """Release expired holds and expire the associated unpaid reservations."""
    now = datetime.now(timezone.utc)
    expired_booking_ids: set[str] = set()

    for hold in store.all("night_holds"):
        if hold.get("state") == "held" and hold.get("expires_at") and _parse_dt(hold["expires_at"]) <= now:
            expired_booking_ids.add(hold["booking_id"])

    expired_list: List[str] = []
    for booking_id in expired_booking_ids:
        async with store.transaction() as tx:
            booking = tx.get("bookings", booking_id)
            if not booking or booking.get("status") not in ("awaiting_payment", "pending"):
                # Clean up stale hold rows even if booking was already settled
                for h in store.all("night_holds"):
                    if h.get("booking_id") == booking_id and h.get("state") == "held" and h.get("expires_at") and _parse_dt(h["expires_at"]) <= now:
                        tx.delete("night_holds", h["id"])
                continue
            if booking.get("payment_status") in ("paid", "refunded"):
                confirm_holds_in_tx(tx, booking)
                continue
            release_holds_in_tx(tx, booking)
            booking["status"] = "expired"
            booking["payment_status"] = "expired"
            booking["updated_at"] = utcnow_iso()
            booking["cancellation_reason"] = "Payment hold expired"
            tx.set("bookings", booking_id, booking)
            expired_list.append(booking_id)
            if on_expire:
                on_expire(booking)
    return expired_list


async def get_availability(store: Store, apartment_id: str, check_in: date, check_out: date,
                           guests: int = 1) -> Dict[str, Any]:
    apartment = store.get("apartments", apartment_id)
    if not apartment or not apartment.get("active", True):
        return {"apartment_id": apartment_id, "available": False, "unavailable_nights": [], "reason": "Apartment not found"}
    if guests > apartment.get("max_guests", 2):
        return {"apartment_id": apartment_id, "available": False, "unavailable_nights": [], "reason": f"Maximum {apartment['max_guests']} guests"}
    await sweep_expired_holds(store)
    keys = night_keys(apartment_id, check_in, check_out)
    now = datetime.now(timezone.utc)
    unavailable = []
    for key in keys:
        hold = store.get("night_holds", key)
        if hold and not (hold.get("state") == "held" and hold.get("expires_at") and _parse_dt(hold["expires_at"]) <= now):
            unavailable.append(key.split(":")[1])
    return {
        "apartment_id": apartment_id,
        "check_in": check_in.isoformat(),
        "check_out": check_out.isoformat(),
        "available": not unavailable,
        "unavailable_nights": unavailable,
    }
