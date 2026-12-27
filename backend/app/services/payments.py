"""Paystack payment gateway + idempotent, server-verified payment processing."""
from __future__ import annotations

import hashlib
import hmac
import json
import logging
from typing import Any, Dict, Optional

import httpx

from app.auth.security import generate_reference, utcnow_iso
from app.config import Settings
from app.db.store import Store
from app.services.availability import confirm_holds_in_tx, release_holds_in_tx
from app.services.notifications import notify

log = logging.getLogger("topayinks.payments")


class PaymentError(Exception):
    pass


def to_kobo(amount_naira: float) -> int:
    return int(round(float(amount_naira) * 100))


def verify_webhook_signature(raw_body: bytes, signature_header: str, settings: Settings) -> bool:
    secret = settings.webhook_secret
    if not secret or not signature_header:
        return False
    expected = hmac.new(secret.encode("utf-8"), raw_body, hashlib.sha512).hexdigest()
    return hmac.compare_digest(expected, signature_header)


class PaystackGateway:
    def __init__(self, settings: Settings):
        self.settings = settings
        self.base = settings.PAYSTACK_BASE_URL.rstrip("/")
        self.headers = {
            "Authorization": f"Bearer {settings.PAYSTACK_SECRET_KEY}",
            "Content-Type": "application/json",
        }

    def initialize(self, reference: str, amount_naira: float, email: str,
                   callback_url: str, metadata: dict) -> Dict[str, Any]:
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(f"{self.base}/transaction/initialize", headers=self.headers, json={
                "email": email,
                "amount": to_kobo(amount_naira),
                "reference": reference,
                "callback_url": callback_url,
                "currency": "NGN",
                "metadata": metadata,
            })
            if resp.status_code >= 400:
                raise PaymentError("Payment initialization failed. Please try again.")
            data = resp.json()
            if not data.get("status"):
                raise PaymentError(data.get("message", "Payment initialization failed"))
            return {"authorization_url": data["data"]["authorization_url"],
                    "access_code": data["data"].get("access_code"),
                    "reference": data["data"]["reference"], "mode": "paystack"}

    def verify(self, reference: str) -> Dict[str, Any]:
        with httpx.Client(timeout=20.0) as client:
            resp = client.get(f"{self.base}/transaction/verify/{reference}", headers=self.headers)
            if resp.status_code >= 400:
                raise PaymentError("Could not verify payment with Paystack")
            data = resp.json()
            tx = data.get("data") or {}
            return {
                "success": bool(data.get("status")) and tx.get("status") == "success",
                "status": tx.get("status", "failed"),
                "amount_kobo": tx.get("amount"),
                "currency": tx.get("currency"),
                "channel": tx.get("channel"),
                "paid_at": tx.get("paid_at"),
                "fees": tx.get("fees"),
                "gateway_ref": tx.get("id"),
                "raw": tx,
            }

    def refund(self, reference: str, amount_naira: Optional[float], reason: str) -> Dict[str, Any]:
        payload: Dict[str, Any] = {"transaction": reference, "reason": reason}
        if amount_naira is not None:
            payload["amount"] = to_kobo(amount_naira)
        with httpx.Client(timeout=20.0) as client:
            resp = client.post(f"{self.base}/refund", headers=self.headers, json=payload)
            if resp.status_code >= 400:
                raise PaymentError("Refund request was rejected by the payment provider")
            data = resp.json()
            if not data.get("status"):
                raise PaymentError(data.get("message", "Refund failed"))
            return {"status": "refunded", "provider_ref": (data.get("data") or {}).get("id"), "raw": data}


class DevGateway:
    """Explicit test-mode adapter used ONLY when no Paystack secret is configured.

    It accepts no card data and cannot mark a booking paid by itself: the sandbox
    resolution endpoint runs through the exact same verification/idempotency engine
    as a signed Paystack webhook.
    """

    def __init__(self, settings: Settings, store: Store):
        self.settings = settings
        self.store = store

    def initialize(self, reference: str, amount_naira: float, email: str,
                   callback_url: str, metadata: dict) -> Dict[str, Any]:
        self.store.set("payment_intents", reference, {
            "id": reference, "reference": reference,
            "amount_kobo": to_kobo(amount_naira), "currency": "NGN",
            "email": email, "metadata": metadata, "status": "pending",
            "created_at": utcnow_iso(),
        })
        return {
            "authorization_url": f"{self.settings.FRONTEND_URL}/payment/sandbox?reference={reference}",
            "access_code": None, "reference": reference, "mode": "sandbox",
        }

    def verify(self, reference: str) -> Dict[str, Any]:
        intent = self.store.get("payment_intents", reference) or {}
        paid = intent.get("status") == "success"
        return {
            "success": paid, "status": intent.get("status", "pending"),
            "amount_kobo": intent.get("amount_kobo"), "currency": "NGN",
            "channel": "sandbox", "paid_at": utcnow_iso() if paid else None,
            "gateway_ref": f"sandbox_{reference}", "raw": intent,
        }

    def refund(self, reference: str, amount_naira: Optional[float], reason: str) -> Dict[str, Any]:
        return {"status": "refunded", "provider_ref": f"sandbox_refund_{reference}", "raw": {"reason": reason}}


def get_gateway(settings: Settings, store: Store):
    # Production requires Paystack. Never silently fall back to sandbox in production.
    if settings.using_paystack:
        return PaystackGateway(settings)
    if settings.DEV_PAYMENTS_ENABLED and settings.ENVIRONMENT != "production":
        return DevGateway(settings, store)
    raise PaymentError("Payment provider is not configured")


async def process_payment_result(store: Store, settings: Settings, *, reference: str,
                                 success: bool, amount_kobo: Optional[int],
                                 channel: Optional[str] = None, provider_event_id: Optional[str] = None,
                                 raw: Optional[dict] = None, paid_at: Optional[str] = None) -> Dict[str, Any]:
    """Single idempotent entry point for verified webhooks, verification calls, and sandbox."""
    if provider_event_id:
        existing_event = store.get("webhook_events", provider_event_id)
        if existing_event:
            return {"duplicate": True, "booking_id": existing_event.get("booking_id"), "status": existing_event.get("result")}

    payment = store.get("payments", reference)
    if not payment:
        raise PaymentError("Unknown payment reference")
    booking_id = payment["booking_id"]

    async with store.transaction() as tx:
        booking = tx.get("bookings", booking_id)
        payment = tx.get("payments", reference)
        if not booking or not payment:
            raise PaymentError("Booking or payment record not found")
        if payment.get("status") in ("paid", "refunded") and success:
            result = "already_paid"
        elif amount_kobo != payment.get("amount_kobo"):
            payment["status"] = "failed"
            payment["failure_reason"] = "Amount mismatch"
            payment["updated_at"] = utcnow_iso()
            tx.set("payments", reference, payment)
            result = "amount_mismatch"
        elif success:
            if booking.get("status") in ("cancelled", "expired", "refunded"):
                payment["status"] = "failed"
                payment["failure_reason"] = "Booking no longer active"
                tx.set("payments", reference, payment)
                result = "booking_inactive"
            else:
                # Re-verify that the inventory hold still belongs to this booking
                for night in booking.get("nights") or []:
                    hold = tx.get("night_holds", f"{booking['apartment_id']}:{night}")
                    if hold and hold.get("booking_id") != booking_id:
                        raise PaymentError("Inventory conflict detected during payment verification")
                confirm_holds_in_tx(tx, booking)
                payment["status"] = "paid"
                payment["channel"] = channel or payment.get("channel")
                payment["paid_at"] = paid_at or utcnow_iso()
                payment["gateway_ref"] = (raw or {}).get("id") or payment.get("gateway_ref")
                payment["updated_at"] = utcnow_iso()
                tx.set("payments", reference, payment)

                booking["status"] = "confirmed"
                booking["payment_status"] = "paid"
                booking["paid_amount"] = round(float(payment["amount"]) + float(booking.get("paid_amount") or 0), 2)
                booking["balance_due"] = max(0.0, round(float(booking["total"]) - float(booking["paid_amount"]), 2))
                booking["updated_at"] = utcnow_iso()
                tx.set("bookings", booking_id, booking)
                result = "confirmed"
        else:
            payment["status"] = "failed"
            payment["failure_reason"] = "Payment failed or declined"
            payment["updated_at"] = utcnow_iso()
            tx.set("payments", reference, payment)
            if payment.get("payment_type") == "balance":
                result = "balance_failed"  # confirmed booking stays intact
            elif booking.get("status") in ("awaiting_payment", "pending"):
                release_holds_in_tx(tx, booking)
                booking["status"] = "cancelled"
                booking["payment_status"] = "failed"
                booking["cancellation_reason"] = "Payment failed"
                booking["updated_at"] = utcnow_iso()
                tx.set("bookings", booking_id, booking)
                result = "failed_released"
            else:
                result = "failed"

        if provider_event_id:
            tx.set("webhook_events", provider_event_id, {
                "id": provider_event_id, "reference": reference,
                "booking_id": booking_id, "result": result, "processed_at": utcnow_iso(),
            })
        final_booking = booking
        final_payment = payment

    guest_email = final_booking["guest"]["email"]
    if result in ("confirmed", "already_paid") and final_payment.get("status") == "paid":
        await notify(store, settings, event="booking_confirmed", audience="user",
                     user_id=final_booking.get("user_id"), title="Your Topayinks reservation is confirmed",
                     body=f"Booking {final_booking['reference']} is confirmed. Receipt attached by email.",
                     link="/dashboard", email_to=guest_email, email_template="Reservation Confirmed",
                     email_data={"Booking Reference": final_booking["reference"],
                                 "Residence": final_booking["apartment_name"],
                                 "Check-in": final_booking["check_in"], "Check-out": final_booking["check_out"],
                                 "Guests": final_booking["guests"], "Amount Paid (NGN)": final_payment["amount"],
                                 "Balance Due (NGN)": final_booking.get("balance_due", 0)})
        await notify(store, settings, event="new_payment", audience="admin",
                     title=f"Payment received · {final_booking['reference']}",
                     body=f"₦{final_payment['amount']:,.2f} received for {final_booking['apartment_name']}.",
                     link="/admin/bookings")
    elif result in ("failed", "failed_released", "balance_failed", "amount_mismatch"):
        await notify(store, settings, event="payment_failed", audience="user",
                     user_id=final_booking.get("user_id"), title="Payment could not be completed",
                     body=f"Payment for {final_booking['reference']} was not successful. {final_booking.get('cancellation_reason', 'You may retry with a different method.')}",
                     link="/dashboard", email_to=guest_email, email_template="Payment Unsuccessful",
                     email_data={"Booking Reference": final_booking["reference"],
                                 "Status": result.replace("_", " ").title()})
    return {"duplicate": False, "result": result, "booking_id": booking_id, "payment_status": final_payment["status"]}
