"""Administrative dashboard: analytics, bookings, payments, refunds, customers, and audit."""
from __future__ import annotations

import csv
import io
from collections import Counter, defaultdict
from datetime import date, datetime, timedelta, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query, Request
from fastapi.responses import StreamingResponse

from app.auth.dependencies import require_admin
from app.auth.security import generate_reference, utcnow_iso
from app.config import Settings
from app.db.store import Store
from app.deps import get_store, settings_dep
from app.models.schemas import BookingStatusUpdate, OfflinePaymentRequest, RefundRequest
from app.services.availability import confirm_holds_in_tx, release_holds_in_tx, sweep_expired_holds
from app.services.notifications import notify
from app.services.payments import PaymentError, get_gateway, process_payment_result, to_kobo

router = APIRouter(prefix="/api/admin", tags=["Admin"])


def audit(store: Store, actor: dict, action: str, target: str, detail: Any, request: Optional[Request] = None) -> None:
    entry = {
        "id": generate_reference("AUD"), "actor": actor.get("email") or actor.get("id"),
        "actor_role": actor.get("role"), "action": action, "target": target,
        "detail": detail, "ip": request.client.host if request and request.client else None,
        "at": utcnow_iso(),
    }
    store.set("audit_logs", entry["id"], entry)


@router.get("/overview")
async def overview(admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    await sweep_expired_holds(store)
    today = date.today().isoformat()
    apartments = [a for a in store.all("apartments") if a.get("active", True)]
    bookings = store.all("bookings")
    payments = store.all("payments")

    active_today = [b for b in bookings if b.get("check_in", "9999") <= today <= b.get("check_out", "9999")
                    and b.get("status") in ("confirmed", "checked_in")]
    occupied_ids = {b["apartment_id"] for b in active_today}

    paid_total = sum(float(p.get("amount") or 0) for p in payments if p.get("status") == "paid")
    refunded_total = sum(float(r.get("amount") or 0) for p in payments for r in (p.get("refunds") or []))

    monthly: Dict[str, float] = defaultdict(float)
    for p in payments:
        if p.get("status") == "paid" and p.get("paid_at"):
            monthly[p["paid_at"][:7]] += float(p.get("amount") or 0)
    months = []
    cursor = date.today().replace(day=1)
    for _ in range(12):
        key = cursor.strftime("%Y-%m")
        months.append({"month": cursor.strftime("%b %Y"), "key": key, "revenue": round(monthly.get(key, 0), 2)})
        cursor = _prev_month(cursor)

    status_counts = Counter(b.get("status") for b in bookings)
    category_counts = Counter(a.get("category") for a in apartments)
    return {
        "stats": {
            "total_reservations": len(bookings),
            "total_revenue": round(paid_total - refunded_total, 2),
            "refunded_total": round(refunded_total, 2),
            "available_apartments": len(apartments) - len(occupied_ids),
            "occupied_apartments": len(occupied_ids),
            "total_apartments": len(apartments),
            "pending_reservations": status_counts["awaiting_payment"] + status_counts["pending"],
            "confirmed_reservations": status_counts["confirmed"] + status_counts["checked_in"],
            "todays_checkins": sum(1 for b in bookings if b.get("check_in") == today and b.get("status") in ("confirmed", "awaiting_payment")),
            "todays_checkouts": sum(1 for b in bookings if b.get("check_out") == today and b.get("status") in ("confirmed", "checked_in")),
            "cancellation_requests": sum(1 for b in bookings if (b.get("cancellation_request") or {}).get("state") == "pending"),
        },
        "monthly_revenue": months,
        "booking_analytics": {
            "by_status": dict(status_counts),
            "by_category": dict(category_counts),
            "occupancy_rate": round(len(occupied_ids) / len(apartments) * 100, 1) if apartments else 0,
            "avg_nights": round(sum(float(b.get("nights_count") or 0) for b in bookings) / len(bookings), 1) if bookings else 0,
        },
        "recent_bookings": sorted(bookings, key=lambda b: b.get("created_at", ""), reverse=True)[:8],
        "unread_notifications": sum(1 for n in store.all("notifications") if n.get("audience") == "admin" and not n.get("read")),
        "unhandled_inquiries": sum(1 for i in store.all("inquiries") if i.get("status") == "new"),
    }


def _prev_month(d: date) -> date:
    return (d - timedelta(days=1)).replace(day=1)


@router.get("/bookings")
async def admin_bookings(
    q: Optional[str] = None, status_filter: Optional[str] = Query(default=None, alias="status"),
    date_from: Optional[date] = None, date_to: Optional[date] = None,
    export: bool = False,
    admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store),
):
    await sweep_expired_holds(store)
    items = store.all("bookings")
    if q:
        needle = q.lower()
        items = [b for b in items if needle in f"{b.get('reference','')} {b.get('guest',{}).get('full_name','')} {b.get('guest',{}).get('email','')} {b.get('apartment_name','')}".lower()]
    if status_filter:
        items = [b for b in items if b.get("status") == status_filter]
    if date_from:
        items = [b for b in items if b.get("check_out", "") >= date_from.isoformat()]
    if date_to:
        items = [b for b in items if b.get("check_in", "") <= date_to.isoformat()]
    items.sort(key=lambda b: b.get("created_at", ""), reverse=True)

    if export:
        buf = io.StringIO()
        writer = csv.writer(buf)
        writer.writerow(["Reference", "Guest", "Email", "Phone", "Apartment", "Check-in", "Check-out",
                         "Guests", "Total (NGN)", "Paid (NGN)", "Balance (NGN)", "Status", "Payment", "Created"])
        for b in items:
            writer.writerow([b["reference"], b["guest"]["full_name"], b["guest"]["email"], b["guest"]["phone"],
                             b["apartment_name"], b["check_in"], b["check_out"], b["guests"],
                             b["total"], b.get("paid_amount", 0), b.get("balance_due", 0),
                             b["status"], b["payment_status"], b["created_at"]])
        return StreamingResponse(iter([buf.getvalue()]), media_type="text/csv",
                                 headers={"Content-Disposition": 'attachment; filename="topayinks-bookings.csv"'})
    return {"items": items, "total": len(items)}


@router.get("/bookings/{booking_id}")
async def admin_booking_detail(booking_id: str, admin: Dict[str, Any] = Depends(require_admin),
                               store: Store = Depends(get_store)):
    booking = store.get("bookings", booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    payments = [p for p in store.all("payments") if p.get("booking_id") == booking_id]
    logs = [a for a in store.all("audit_logs") if booking_id in str(a.get("target", ""))]
    return {"booking": booking, "payments": payments, "audit": sorted(logs, key=lambda x: x.get("at", ""), reverse=True)}


@router.post("/bookings/{booking_id}/status")
async def update_booking_status(booking_id: str, payload: BookingStatusUpdate,
                                request: Request, admin: Dict[str, Any] = Depends(require_admin),
                                store: Store = Depends(get_store), settings: Settings = Depends(settings_dep)):
    booking = store.get("bookings", booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    new_status = payload.status.value
    if new_status in ("confirmed", "checked_in") and float(booking.get("balance_due") or 0) > 0:
        raise HTTPException(status_code=400, detail="Outstanding balance must be paid before this status change")
    if new_status == "checked_in" and booking.get("status") not in ("confirmed",):
        raise HTTPException(status_code=400, detail="Only confirmed bookings can be checked in")
    if new_status == "checked_out" and booking.get("status") != "checked_in":
        raise HTTPException(status_code=400, detail="Only checked-in bookings can be checked out")

    async with store.transaction() as tx:
        b = tx.get("bookings", booking_id)
        b["status"] = new_status
        if new_status == "confirmed":
            b["payment_status"] = "paid"
            confirm_holds_in_tx(tx, b)
        if new_status in ("cancelled", "refunded", "expired"):
            release_holds_in_tx(tx, b)
        b["updated_at"] = utcnow_iso()
        b.setdefault("audit", []).append({"event": f"status:{new_status}", "at": utcnow_iso(), "actor": admin["email"], "note": payload.note})
        tx.set("bookings", booking_id, b)
    audit(store, admin, f"booking.status.{new_status}", booking_id, {"note": payload.note}, request)
    await notify(store, settings, event="booking_status", audience="user", user_id=booking["user_id"],
                 title=f"Reservation {new_status.replace('_', ' ').title()}",
                 body=f"Booking {booking['reference']} is now {new_status.replace('_', ' ')}.",
                 link="/dashboard", email_to=booking["guest"]["email"],
                 email_template=f"Reservation {new_status.replace('_', ' ').title()}",
                 email_data={"Booking Reference": booking["reference"], "Residence": booking["apartment_name"], "Status": new_status})
    return store.get("bookings", booking_id)


@router.post("/bookings/{booking_id}/offline-payment")
async def record_offline_payment(booking_id: str, payload: OfflinePaymentRequest,
                                 request: Request, admin: Dict[str, Any] = Depends(require_admin),
                                 store: Store = Depends(get_store), settings: Settings = Depends(settings_dep)):
    booking = store.get("bookings", booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.get("status") in ("cancelled", "refunded", "expired"):
        raise HTTPException(status_code=400, detail="Cannot record payment on a closed reservation")
    if payload.amount > float(booking.get("balance_due") or 0) + 0.01:
        raise HTTPException(status_code=400, detail="Amount exceeds the outstanding balance")

    payment_ref = generate_reference("OFF")
    payment = {
        "id": payment_ref, "reference": payment_ref, "booking_id": booking_id,
        "booking_reference": booking["reference"], "user_id": booking["user_id"],
        "provider": "offline", "payment_type": "offline", "amount": payload.amount,
        "amount_kobo": to_kobo(payload.amount), "currency": "NGN",
        "status": "paid", "channel": payload.method, "method_reference": payload.reference,
        "note": payload.note, "recorded_by": admin["email"],
        "paid_at": utcnow_iso(), "created_at": utcnow_iso(), "updated_at": utcnow_iso(),
        "receipt_number": f"RCP-{booking['reference'][4:]}-OFF",
    }
    async with store.transaction() as tx:
        b = tx.get("bookings", booking_id)
        b["paid_amount"] = round(float(b.get("paid_amount") or 0) + payload.amount, 2)
        b["balance_due"] = max(0.0, round(float(b["total"]) - float(b["paid_amount"]), 2))
        b["payment_status"] = "paid" if b["balance_due"] <= 0 else "awaiting_payment"
        if b["balance_due"] <= 0 and b["status"] in ("awaiting_payment", "pending"):
            b["status"] = "confirmed"
            confirm_holds_in_tx(tx, b)
        b["updated_at"] = utcnow_iso()
        tx.set("bookings", booking_id, b)
        tx.set("payments", payment_ref, payment)
    audit(store, admin, "booking.offline_payment", booking_id,
          {"amount": payload.amount, "method": payload.method, "reference": payload.reference, "note": payload.note}, request)
    await notify(store, settings, event="payment_confirmed", audience="user", user_id=booking["user_id"],
                 title="Payment received", body=f"₦{payload.amount:,.2f} recorded for {booking['reference']}.",
                 link="/dashboard", email_to=booking["guest"]["email"], email_template="Payment Received",
                 email_data={"Booking Reference": booking["reference"], "Amount (NGN)": payload.amount,
                             "Method": payload.method, "Balance Due (NGN)": store.get("bookings", booking_id)["balance_due"]})
    return {"booking": store.get("bookings", booking_id), "payment": payment}


@router.post("/bookings/{booking_id}/refund")
async def refund_booking(booking_id: str, payload: RefundRequest,
                         request: Request, admin: Dict[str, Any] = Depends(require_admin),
                         store: Store = Depends(get_store), settings: Settings = Depends(settings_dep)):
    booking = store.get("bookings", booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    paid_payments = [p for p in store.all("payments") if p.get("booking_id") == booking_id and p.get("status") == "paid"]
    if not paid_payments:
        raise HTTPException(status_code=400, detail="No paid transaction available to refund")
    total_paid = sum(float(p["amount"]) for p in paid_payments)
    amount = float(payload.amount) if payload.amount is not None else total_paid
    if amount <= 0 or amount > total_paid + 0.01:
        raise HTTPException(status_code=400, detail="Invalid refund amount")
    gateway = get_gateway(settings, store)
    primary = max(paid_payments, key=lambda p: p.get("paid_at", ""))
    try:
        if settings.using_paystack and primary.get("provider") == "paystack":
            gateway.refund(primary["reference"], amount, payload.reason)
        refund_record = {"id": generate_reference("REF"), "amount": amount, "reason": payload.reason,
                         "processed_by": admin["email"], "at": utcnow_iso()}
    except PaymentError as exc:
        raise HTTPException(status_code=502, detail=str(exc))

    async with store.transaction() as tx:
        b = tx.get("bookings", booking_id)
        b["status"] = "refunded"
        b["payment_status"] = "refunded"
        b["refund"] = refund_record
        b["updated_at"] = utcnow_iso()
        release_holds_in_tx(tx, b)
        tx.set("bookings", booking_id, b)
        for p in paid_payments:
            p["status"] = "refunded"
            p.setdefault("refunds", []).append(refund_record)
            p["updated_at"] = utcnow_iso()
            tx.set("payments", p["reference"], p)
    audit(store, admin, "booking.refund", booking_id, {"amount": amount, "reason": payload.reason}, request)
    await notify(store, settings, event="refund_updated", audience="user", user_id=booking["user_id"],
                 title="Refund processed", body=f"A refund of ₦{amount:,.2f} has been processed for {booking['reference']}.",
                 link="/dashboard", email_to=booking["guest"]["email"], email_template="Refund Processed",
                 email_data={"Booking Reference": booking["reference"], "Refund Amount (NGN)": amount, "Reason": payload.reason})
    return store.get("bookings", booking_id)


@router.post("/bookings/{booking_id}/cancel")
async def admin_cancel_booking(booking_id: str, payload: Optional[RefundRequest] = None,
                               request: Request = None, admin: Dict[str, Any] = Depends(require_admin),
                               store: Store = Depends(get_store), settings: Settings = Depends(settings_dep)):
    booking = store.get("bookings", booking_id)
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    if booking.get("status") in ("checked_out", "cancelled", "refunded"):
        raise HTTPException(status_code=400, detail="This booking cannot be cancelled")
    if float(booking.get("paid_amount") or 0) > 0:
        raise HTTPException(status_code=400, detail="Paid bookings must be refunded before cancellation")
    async with store.transaction() as tx:
        b = tx.get("bookings", booking_id)
        b["status"] = "cancelled"
        b["payment_status"] = "failed" if booking.get("payment_status") == "awaiting_payment" else "pending"
        b["cancellation_reason"] = (payload.reason if payload else "Cancelled by administrator")
        b["updated_at"] = utcnow_iso()
        release_holds_in_tx(tx, b)
        tx.set("bookings", booking_id, b)
    audit(store, admin, "booking.cancel", booking_id, {"reason": b["cancellation_reason"]}, request)
    await notify(store, settings, event="booking_cancelled", audience="user", user_id=booking["user_id"],
                 title="Reservation cancelled", body=f"Booking {booking['reference']} was cancelled. {b['cancellation_reason']}",
                 link="/dashboard", email_to=booking["guest"]["email"], email_template="Reservation Cancelled",
                 email_data={"Booking Reference": booking["reference"], "Residence": booking["apartment_name"], "Reason": b["cancellation_reason"]})
    return store.get("bookings", booking_id)


@router.get("/customers")
async def list_customers(q: Optional[str] = None, admin: Dict[str, Any] = Depends(require_admin),
                         store: Store = Depends(get_store)):
    users = [u for u in store.all("users") if u.get("role") != "admin"]
    if q:
        needle = q.lower()
        users = [u for u in users if needle in f"{u.get('full_name','')} {u.get('email','')} {u.get('phone','')}".lower()]
    bookings = store.all("bookings")
    for u in users:
        ub = [b for b in bookings if b.get("user_id") == u["id"]]
        u["booking_count"] = len(ub)
        u["total_spent"] = round(sum(float(b.get("paid_amount") or 0) for b in ub), 2)
    return {"items": sorted(users, key=lambda u: u.get("created_at", ""), reverse=True)}


@router.patch("/customers/{email}/status")
async def set_customer_status(email: str, payload: dict, request: Request,
                              admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    user = store.get("users", email.lower())
    if not user:
        raise HTTPException(status_code=404, detail="Customer not found")
    if payload.get("status") not in ("active", "suspended"):
        raise HTTPException(status_code=400, detail="status must be active or suspended")
    user["status"] = payload["status"]
    store.set("users", user["id"], user)
    audit(store, admin, "customer.status", user["id"], {"status": user["status"]}, request)
    return {k: v for k, v in user.items() if k != "password_hash"}


@router.get("/inquiries")
async def list_inquiries(admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    return {"items": sorted(store.all("inquiries"), key=lambda x: x.get("created_at", ""), reverse=True)}


@router.patch("/inquiries/{inquiry_id}")
async def update_inquiry(inquiry_id: str, payload: dict, admin: Dict[str, Any] = Depends(require_admin),
                         store: Store = Depends(get_store)):
    item = store.get("inquiries", inquiry_id)
    if not item:
        raise HTTPException(status_code=404, detail="Inquiry not found")
    if payload.get("status") not in ("new", "in_progress", "resolved"):
        raise HTTPException(status_code=400, detail="Invalid status")
    item["status"] = payload["status"]
    item["updated_at"] = utcnow_iso()
    store.set("inquiries", inquiry_id, item)
    return item


@router.get("/notifications")
async def admin_notifications(admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    notes = [n for n in store.all("notifications") if n.get("audience") == "admin"]
    return {"items": sorted(notes, key=lambda n: n.get("created_at", ""), reverse=True)[:100]}


@router.post("/notifications/read-all")
async def mark_all_read(admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    for n in store.all("notifications"):
        if n.get("audience") == "admin" and not n.get("read"):
            n["read"] = True
            store.set("notifications", n["id"], n)
    return {"message": "All notifications marked as read"}


@router.get("/email-outbox")
async def email_outbox(admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    return {"items": sorted(store.all("email_outbox"), key=lambda e: e.get("created_at", ""), reverse=True)[:100]}


@router.get("/audit-logs")
async def audit_logs(admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    return {"items": sorted(store.all("audit_logs"), key=lambda a: a.get("at", ""), reverse=True)[:200]}
