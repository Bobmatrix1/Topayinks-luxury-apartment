"""Payment initialization, server-side verification, signed webhooks, and receipt history."""
from __future__ import annotations

from datetime import datetime, timezone
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, Header, HTTPException, Request, status
from fastapi.responses import HTMLResponse

from app.auth.dependencies import get_current_user, get_optional_user, require_admin
from app.auth.security import generate_reference, utcnow_iso
from app.config import Settings
from app.db.store import Store
from app.deps import get_store, settings_dep
from app.models.schemas import PaymentInitializeRequest
from app.services.payments import (
    PaymentError, get_gateway, process_payment_result, to_kobo, verify_webhook_signature,
)

router = APIRouter(prefix="/api", tags=["Payments"])


def _assert_owner(booking: dict, user: dict) -> None:
    if user.get("role") != "admin" and booking.get("user_id") != user["id"]:
        raise HTTPException(status_code=403, detail="Not permitted to access this reservation")


@router.post("/payments/initialize")
async def initialize_payment(payload: PaymentInitializeRequest,
                             user: Dict[str, Any] = Depends(get_current_user),
                             store: Store = Depends(get_store),
                             settings: Settings = Depends(settings_dep)):
    booking = store.get("bookings", payload.booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    _assert_owner(booking, user)

    if payload.payment_type == "balance":
        if booking.get("status") != "confirmed" or float(booking.get("balance_due") or 0) <= 0:
            raise HTTPException(status_code=400, detail="There is no balance due for this reservation")
        amount = float(booking["balance_due"])
        payment_ref = generate_reference("PAY")
        payment = {
            "id": payment_ref, "reference": payment_ref, "booking_id": booking["id"],
            "booking_reference": booking["reference"], "user_id": booking["user_id"],
            "provider": "paystack" if settings.using_paystack else "sandbox",
            "payment_type": "balance", "amount": amount, "amount_kobo": to_kobo(amount),
            "currency": "NGN", "status": "pending", "created_at": utcnow_iso(),
            "updated_at": utcnow_iso(), "receipt_number": f"RCP-{booking['reference'][4:]}-B",
        }
        store.set("payments", payment_ref, payment)
    else:
        payment_ref = booking.get("payment_reference", "")
        payment = store.get("payments", payment_ref)
        if not payment:
            raise HTTPException(status_code=404, detail="Payment record not found")
        if booking.get("status") not in ("awaiting_payment", "pending"):
            raise HTTPException(status_code=400, detail="This reservation is no longer awaiting payment")
        if booking.get("hold_expires_at"):
            expires = datetime.fromisoformat(booking["hold_expires_at"])
            if expires.astimezone(timezone.utc) <= datetime.now(timezone.utc):
                raise HTTPException(status_code=410, detail="Your reservation hold has expired. Please create a new booking.")
        if payment.get("status") in ("paid", "refunded"):
            raise HTTPException(status_code=400, detail="This reservation has already been paid")
        amount = float(payment["amount"])

    gateway = get_gateway(settings, store)
    callback_url = f"{settings.FRONTEND_URL}/payment/callback?reference={booking['reference']}"
    try:
        result = gateway.initialize(
            reference=payment_ref, amount_naira=amount,
            email=booking["guest"]["email"], callback_url=callback_url,
            metadata={"booking_id": booking["id"], "booking_reference": booking["reference"],
                      "apartment": booking["apartment_name"], "payment_type": payment["payment_type"]},
        )
    except PaymentError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    if payment.get("status") == "awaiting_payment":
        payment["status"] = "pending"
        payment["updated_at"] = utcnow_iso()
        store.set("payments", payment_ref, payment)
    return {
        **result,
        "amount": amount,
        "currency": "NGN",
        "booking_reference": booking["reference"],
        "payment_reference": payment_ref,
    }


@router.get("/payments/verify/{reference}")
async def verify_payment(reference: str,
                         user: Dict[str, Any] = Depends(get_current_user),
                         store: Store = Depends(get_store),
                         settings: Settings = Depends(settings_dep)):
    payment = store.get("payments", reference)
    if not payment:
        raise HTTPException(status_code=404, detail="Payment reference not found")
    booking = store.get("bookings", payment["booking_id"])
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    _assert_owner(booking, user)
    gateway = get_gateway(settings, store)
    try:
        verification = gateway.verify(reference)
    except PaymentError as exc:
        raise HTTPException(status_code=502, detail=str(exc))
    outcome = await process_payment_result(
        store, settings, reference=reference, success=verification["success"],
        amount_kobo=verification.get("amount_kobo"), channel=verification.get("channel"),
        raw=verification.get("raw"), paid_at=verification.get("paid_at"),
        provider_event_id=f"verify:{reference}:{verification.get('status')}",
    )
    return {"verification": {k: v for k, v in verification.items() if k != "raw"},
            "outcome": outcome, "booking": store.get("bookings", booking["id"])}


@router.post("/webhooks/paystack")
async def paystack_webhook(request: Request,
                           x_paystack_signature: Optional[str] = Header(default=None),
                           store: Store = Depends(get_store),
                           settings: Settings = Depends(settings_dep)):
    raw = await request.body()
    if not verify_webhook_signature(raw, x_paystack_signature or "", settings):
        raise HTTPException(status_code=401, detail="Invalid webhook signature")
    try:
        payload = await request.json()
    except Exception:
        raise HTTPException(status_code=400, detail="Malformed webhook payload")

    event = str(payload.get("event") or "")
    data = payload.get("data") or {}
    reference = data.get("reference")
    if event in ("charge.success", "charge.failed") and reference:
        event_id = f"{event}:{data.get('id') or reference}"
        try:
            await process_payment_result(
                store, settings, reference=reference,
                success=(event == "charge.success"),
                amount_kobo=data.get("amount"),
                channel=data.get("channel"),
                provider_event_id=event_id,
                raw=data,
                paid_at=data.get("paid_at"),
            )
        except PaymentError as exc:
            # Signature is valid, but reference/amount is inconsistent: do not retry indefinitely.
            store.set("webhook_events", event_id, {
                "id": event_id, "reference": reference, "result": "rejected",
                "reason": str(exc), "processed_at": utcnow_iso(),
            })
    return {"status": "ok"}


@router.post("/payments/sandbox/resolve")
async def sandbox_resolve(payload: dict,
                          user: Dict[str, Any] = Depends(get_current_user),
                          store: Store = Depends(get_store),
                          settings: Settings = Depends(settings_dep)):
    """Development-only simulated Paystack callback; runs the real verification engine."""
    if settings.using_paystack or settings.ENVIRONMENT == "production" or not settings.DEV_PAYMENTS_ENABLED:
        raise HTTPException(status_code=404, detail="Sandbox is disabled")
    reference = str(payload.get("reference") or "")
    outcome = str(payload.get("outcome") or "")
    if outcome not in ("success", "failed"):
        raise HTTPException(status_code=400, detail="outcome must be 'success' or 'failed'")
    intent = store.get("payment_intents", reference)
    payment = store.get("payments", reference)
    if not intent or not payment:
        raise HTTPException(status_code=404, detail="Unknown sandbox payment reference")
    _assert_owner(store.get("bookings", payment["booking_id"]), user)
    intent["status"] = outcome
    store.set("payment_intents", reference, intent)
    return await process_payment_result(
        store, settings, reference=reference, success=(outcome == "success"),
        amount_kobo=intent["amount_kobo"], channel="sandbox",
        provider_event_id=f"sandbox:{reference}:{outcome}", raw=intent,
    )


@router.get("/customers/payments")
async def my_payment_history(user: Dict[str, Any] = Depends(get_current_user), store: Store = Depends(get_store)):
    items = [p for p in store.all("payments") if p.get("user_id") == user["id"]]
    items.sort(key=lambda p: p.get("created_at", ""), reverse=True)
    return {"items": items}


@router.get("/payments/{reference}/receipt", response_class=HTMLResponse)
async def payment_receipt(reference: str, user: Dict[str, Any] = Depends(get_current_user),
                          store: Store = Depends(get_store)):
    payment = store.get("payments", reference)
    if not payment:
        raise HTTPException(status_code=404, detail="Payment not found")
    _assert_owner(store.get("bookings", payment["booking_id"]), user)
    booking = store.get("bookings", payment["booking_id"])
    return f"""<!doctype html><html><head><title>Topayinks Receipt {reference}</title></head>
<body style="font-family:Georgia,serif;max-width:640px;margin:40px auto;color:#231f20">
<div style="background:#5c1f2e;color:#fff;padding:26px 30px;border-radius:14px 14px 0 0"><h1 style="margin:0;font-family:'Old English Text MT','Cloister Black',Georgia,serif;font-size:36px;font-weight:normal">Topayinks</h1>
<div style="font-size:11px;letter-spacing:3px;color:#e6c98a">PAYMENT RECEIPT</div></div>
<div style="border:1px solid #e8dfd2;padding:30px;border-radius:0 0 14px 14px;font-family:Arial,sans-serif;font-size:14px;line-height:1.9">
<p><strong>Receipt No:</strong> {payment.get('receipt_number')}<br>
<strong>Payment Reference:</strong> {reference}<br>
<strong>Booking:</strong> {booking['reference']} · {booking['apartment_name']}<br>
<strong>Guest:</strong> {booking['guest']['full_name']}<br>
<strong>Amount:</strong> ₦{payment['amount']:,.2f}<br>
<strong>Status:</strong> {payment['status'].upper()}<br>
<strong>Channel:</strong> {payment.get('channel') or '—'}<br>
<strong>Date:</strong> {payment.get('paid_at') or payment['created_at']}</p>
<p style="color:#777;font-size:12px">Topayinks Luxury Apartments · Your Comfort. Your Space. Your Stay.</p>
</div></body></html>"""
