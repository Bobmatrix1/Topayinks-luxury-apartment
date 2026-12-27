"""Reservation engine: authoritative availability, holds, pricing, and guest bookings."""
from __future__ import annotations

from datetime import datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, status
from fastapi.responses import HTMLResponse

from app.auth.dependencies import get_current_user, require_admin
from app.auth.security import generate_reference, utcnow_iso
from app.config import Settings
from app.db.store import Store
from app.deps import get_store, settings_dep
from app.models.schemas import AvailabilityRequest, BookingCreate, CancellationRequest, GuestDetails
from app.services.availability import AvailabilityConflict, create_hold_in_tx, get_availability, night_dates, sweep_expired_holds
from app.services.notifications import notify
from app.services.payments import to_kobo
from app.services.pricing import calculate_quote

router = APIRouter(prefix="/api", tags=["Bookings"])


def _format_booking(b: Dict[str, Any], store: Store) -> Dict[str, Any]:
    payment = store.get("payments", b.get("payment_reference", "")) or {}
    return {
        **b,
        "payment": {
            "reference": payment.get("reference"),
            "status": payment.get("status"),
            "amount": payment.get("amount"),
            "channel": payment.get("channel"),
            "paid_at": payment.get("paid_at"),
            "receipt_number": payment.get("receipt_number"),
        } if payment else None,
    }


@router.post("/availability")
async def search_availability(payload: AvailabilityRequest, store: Store = Depends(get_store)):
    """Server-authoritative availability search across one or all apartments."""
    await sweep_expired_holds(store)
    apartments = store.all("apartments") if not payload.apartment_id else [store.get("apartments", payload.apartment_id)]
    apartments = [a for a in apartments if a and a.get("active", True)]
    results = []
    for apt in apartments:
        av = await get_availability(store, apt["id"], payload.check_in, payload.check_out, payload.guests)
        if av["available"]:
            quote = calculate_quote(store, apt, payload.check_in, payload.check_out)
            results.append({
                "apartment_id": apt["id"], "name": apt["name"],
                "bedrooms": apt["bedrooms"], "max_guests": apt["max_guests"],
                "base_price": apt["base_price"], "available": True,
                "total": quote["total"], "amount_due_now": quote["amount_due_now"],
            })
    results.sort(key=lambda r: r["base_price"])
    return {
        "check_in": payload.check_in.isoformat(),
        "check_out": payload.check_out.isoformat(),
        "guests": payload.guests,
        "rooms": payload.rooms,
        "available_count": len(results),
        "sufficient_for_rooms": len(results) >= payload.rooms,
        "items": results,
    }


@router.post("/bookings", status_code=status.HTTP_201_CREATED)
async def create_booking(payload: BookingCreate,
                         user: Dict[str, Any] = Depends(get_current_user),
                         store: Store = Depends(get_store),
                         settings: Settings = Depends(settings_dep)):
    if payload.rooms != 1:
        raise HTTPException(status_code=400, detail="Each reservation books one residence. Please contact our concierge for multi-unit group bookings.")
    apt = store.get("apartments", payload.apartment_id)
    if not apt or not apt.get("active", True):
        raise HTTPException(status_code=404, detail="Selected apartment is not available")
    if payload.guests > apt["max_guests"]:
        raise HTTPException(status_code=400, detail=f"{apt['name']} accommodates up to {apt['max_guests']} guests")

    # Idempotent replay protection
    if payload.idempotency_key:
        for existing in store.query("bookings", idempotency_key=payload.idempotency_key, user_id=user["id"]):
            return _format_booking(existing, store)

    quote = calculate_quote(store, apt, payload.check_in, payload.check_out)
    now = datetime.now(timezone.utc)
    expires_at = (now + timedelta(minutes=settings.HOLD_MINUTES)).isoformat()

    while True:
        reference = generate_reference("TPY")
        if not store.get("bookings", reference):
            break
    payment_ref = generate_reference("PAY")
    booking_id = reference
    hold_id = generate_reference("HLD")

    booking = {
        "id": booking_id, "reference": reference, "user_id": user["id"],
        "apartment_id": apt["id"], "apartment_name": apt["name"],
        "designation": apt["designation"], "floor_label": apt["floor_label"],
        "images": apt.get("images") or [],
        "check_in": payload.check_in.isoformat(), "check_out": payload.check_out.isoformat(),
        "nights": night_dates(payload.check_in, payload.check_out),
        "nights_count": quote["nights"], "guests": payload.guests, "rooms": payload.rooms,
        "guest": payload.guest.model_dump(),
        "pricing": quote, "subtotal": quote["subtotal"], "total": quote["total"],
        "paid_amount": 0.0, "balance_due": quote["amount_due_now"],
        "payment_status": "awaiting_payment", "status": "awaiting_payment",
        "payment_reference": payment_ref, "hold_id": hold_id, "hold_expires_at": expires_at,
        "idempotency_key": payload.idempotency_key,
        "check_in_time": apt.get("check_in_time", "14:00"), "check_out_time": apt.get("check_out_time", "11:00"),
        "created_at": utcnow_iso(), "updated_at": utcnow_iso(),
        "audit": [{"event": "created", "at": utcnow_iso(), "actor": user["id"]}],
    }
    payment = {
        "id": payment_ref, "reference": payment_ref, "booking_id": booking_id,
        "booking_reference": reference, "user_id": user["id"], "provider": "paystack" if settings.using_paystack else "sandbox",
        "payment_type": "deposit_or_full", "amount": quote["amount_due_now"],
        "amount_kobo": to_kobo(quote["amount_due_now"]), "currency": "NGN",
        "status": "awaiting_payment", "channel": None, "created_at": utcnow_iso(),
        "updated_at": utcnow_iso(), "receipt_number": f"RCP-{reference[4:]}",
    }

    try:
        async with store.transaction() as tx:
            create_hold_in_tx(tx, apt["id"], booking_id, hold_id, payload.check_in, payload.check_out, expires_at)
            tx.set("bookings", booking_id, booking)
            tx.set("payments", payment_ref, payment)
    except AvailabilityConflict as exc:
        raise HTTPException(status_code=409, detail={
            "message": "Those dates were just taken. Please choose different dates.",
            "unavailable_nights": exc.nights,
        })

    await notify(store, settings, event="booking_created", audience="user", user_id=user["id"],
                 title="Complete your Topayinks reservation",
                 body=f"Your {settings.HOLD_MINUTES}-minute hold for {apt['name']} ({reference}) is active. Complete payment to confirm.",
                 link=f"/checkout/{reference}", email_to=payload.guest.email,
                 email_template="Reservation Awaiting Payment",
                 email_data={"Booking Reference": reference, "Residence": apt["name"],
                             "Check-in": booking["check_in"], "Check-out": booking["check_out"],
                             "Amount Due (NGN)": quote["amount_due_now"], "Hold Expires": expires_at[:19] + " UTC"})
    await notify(store, settings, event="new_booking", audience="admin",
                 title=f"New reservation · {reference}",
                 body=f"{payload.guest.full_name} selected {apt['name']} for {booking['check_in']} → {booking['check_out']}.",
                 link="/admin/bookings")
    return _format_booking(booking, store)


@router.get("/bookings")
async def my_bookings(status_filter: Optional[str] = Query(default=None, alias="status"),
                      user: Dict[str, Any] = Depends(get_current_user), store: Store = Depends(get_store)):
    await sweep_expired_holds(store)
    items = store.query("bookings", user_id=user["id"])
    if status_filter:
        items = [b for b in items if b.get("status") == status_filter]
    items.sort(key=lambda b: b.get("created_at", ""), reverse=True)
    return {"items": [_format_booking(b, store) for b in items]}


@router.get("/bookings/reference/{reference}")
async def booking_by_reference(reference: str, user: Dict[str, Any] = Depends(get_current_user),
                               store: Store = Depends(get_store)):
    booking = store.get("bookings", reference.upper())
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if user.get("role") != "admin" and booking.get("user_id") != user["id"]:
        raise HTTPException(status_code=403, detail="You are not permitted to view this booking")
    return _format_booking(booking, store)


@router.get("/bookings/{booking_id}")
async def get_booking(booking_id: str, user: Dict[str, Any] = Depends(get_current_user),
                      store: Store = Depends(get_store)):
    booking = store.get("bookings", booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if user.get("role") != "admin" and booking.get("user_id") != user["id"]:
        raise HTTPException(status_code=403, detail="You are not permitted to view this booking")
    return _format_booking(booking, store)


@router.patch("/bookings/{booking_id}/guest")
async def update_guest_details(booking_id: str, payload: GuestDetails,
                               user: Dict[str, Any] = Depends(get_current_user),
                               store: Store = Depends(get_store)):
    booking = store.get("bookings", booking_id)
    if not booking or booking.get("user_id") != user["id"]:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.get("status") not in ("awaiting_payment", "pending"):
        raise HTTPException(status_code=400, detail="Guest details are locked once payment is in progress")
    booking["guest"] = payload.model_dump()
    booking["updated_at"] = utcnow_iso()
    store.set("bookings", booking_id, booking)
    return booking


@router.post("/bookings/{booking_id}/cancel-request")
async def request_cancellation(booking_id: str, payload: CancellationRequest,
                               user: Dict[str, Any] = Depends(get_current_user),
                               store: Store = Depends(get_store), settings: Settings = Depends(settings_dep)):
    booking = store.get("bookings", booking_id)
    if not booking or booking.get("user_id") != user["id"]:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.get("status") in ("cancelled", "refunded", "checked_out", "expired"):
        raise HTTPException(status_code=400, detail="This booking cannot be cancelled")
    booking["cancellation_request"] = {"reason": payload.reason, "requested_at": utcnow_iso(), "state": "pending"}
    booking["updated_at"] = utcnow_iso()
    store.set("bookings", booking_id, booking)
    await notify(store, settings, event="cancellation_request", audience="admin",
                 title=f"Cancellation request · {booking['reference']}",
                 body=f"{booking['guest']['full_name']} requested cancellation: {payload.reason}",
                 link="/admin/bookings")
    return {"message": "Cancellation request received. Our reservations team will review it shortly.", "booking": booking}


@router.get("/bookings/{booking_id}/receipt", response_class=HTMLResponse)
async def booking_receipt(booking_id: str, user: Dict[str, Any] = Depends(get_current_user),
                          store: Store = Depends(get_store)):
    booking = store.get("bookings", booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if user.get("role") != "admin" and booking.get("user_id") != user["id"]:
        raise HTTPException(status_code=403, detail="Not permitted")
    payment = store.get("payments", booking.get("payment_reference", "")) or {}
    lines = "".join(
        f"<tr><td style='padding:8px 0'>{l['date']} · {l['label']}</td><td style='text-align:right;padding:8px 0'>₦{l['amount']:,.2f}</td></tr>"
        for l in (booking.get("pricing") or {}).get("lines", [])
    )
    return f"""<!doctype html><html><head><title>Receipt {booking['reference']}</title></head>
<body style="font-family:Georgia,serif;max-width:680px;margin:40px auto;color:#231f20">
<div style="background:#5c1f2e;color:#fff;padding:28px 32px;border-radius:14px 14px 0 0">
<h1 style="margin:0;font-family:'Old English Text MT','Cloister Black',Georgia,serif;font-size:36px;font-weight:normal">Topayinks</h1><div style="letter-spacing:3px;font-size:11px;color:#e6c98a">LUXURY APARTMENTS · OFFICIAL RECEIPT</div>
</div>
<div style="border:1px solid #e8dfd2;padding:32px;border-radius:0 0 14px 14px">
<p><strong>Booking Reference:</strong> {booking['reference']}<br>
<strong>Receipt Number:</strong> {payment.get('receipt_number', 'Pending')}<br>
<strong>Guest:</strong> {booking['guest']['full_name']} ({booking['guest']['email']})<br>
<strong>Residence:</strong> {booking['apartment_name']} · {booking['floor_label']}<br>
<strong>Stay:</strong> {booking['check_in']} → {booking['check_out']} ({booking['nights_count']} nights, {booking['guests']} guests)<br>
<strong>Status:</strong> {booking['status'].replace('_',' ').title()} · Payment: {booking['payment_status'].title()}</p>
<table style="width:100%;border-top:1px solid #e8dfd2;font-family:Arial,sans-serif;font-size:14px">{lines}
<tr style="border-top:1px solid #e8dfd2;font-weight:bold"><td style="padding:12px 0">Total</td><td style="text-align:right;padding:12px 0">₦{booking['total']:,.2f}</td></tr>
<tr><td>Amount Paid</td><td style="text-align:right">₦{booking.get('paid_amount', 0):,.2f}</td></tr>
<tr><td>Balance Due</td><td style="text-align:right">₦{booking.get('balance_due', 0):,.2f}</td></tr>
</table><p style="margin-top:28px;font-size:12px;color:#777">Thank you for choosing Topayinks Luxury Apartments. Your Comfort. Your Space. Your Stay.</p>
</div></body></html>"""
