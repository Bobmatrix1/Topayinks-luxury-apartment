"""End-to-end workflow tests for the Topayinks reservation and payment engine."""
from __future__ import annotations

import hashlib
import hmac
import json
import os
import tempfile
from datetime import date, timedelta

os.environ["ENVIRONMENT"] = "development"
os.environ["LOCAL_DATA_FILE"] = os.path.join(tempfile.gettempdir(), "topayinks_test_db.json")
os.environ["DEV_JWT_SECRET"] = "test-only-secret-at-least-32-characters"
os.environ["RATE_LIMIT_PER_MINUTE"] = "10000"
os.environ["PAYSTACK_SECRET_KEY"] = ""
os.environ["PAYSTACK_WEBHOOK_SECRET"] = "test_webhook_secret_only"
os.environ["HOLD_MINUTES"] = "30"
if os.path.exists(os.environ["LOCAL_DATA_FILE"]):
    os.remove(os.environ["LOCAL_DATA_FILE"])

from fastapi.testclient import TestClient  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.deps import get_store  # noqa: E402
get_settings.cache_clear()
get_store.cache_clear()
from app.main import app  # noqa: E402

client = TestClient(app)
settings = get_settings()


def _login(email: str, password: str) -> dict:
    r = client.post("/api/auth/login", json={"email": email, "password": password})
    assert r.status_code == 200, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


ADMIN = _login(settings.SEED_ADMIN_EMAIL, settings.SEED_ADMIN_PASSWORD)
GUEST_EMAIL = "guest.test@example.com"
GUEST_PASS = "StrongGuest#2026"


def _register_guest():
    r = client.post("/api/auth/register", json={
        "full_name": "Test Guest", "email": GUEST_EMAIL, "phone": "+2348012345678", "password": GUEST_PASS,
    })
    if r.status_code == 409:
        return _login(GUEST_EMAIL, GUEST_PASS)
    assert r.status_code == 201, r.text
    return {"Authorization": f"Bearer {r.json()['token']}"}


GUEST = _register_guest()
DATES = {"check_in": (date.today() + timedelta(days=45)).isoformat(),
         "check_out": (date.today() + timedelta(days=48)).isoformat()}


def _book(apartment_id="paris", check_in=None, check_out=None, idempotency_key=None, headers=None):
    payload = {
        "apartment_id": apartment_id,
        "check_in": check_in or DATES["check_in"],
        "check_out": check_out or DATES["check_out"],
        "guests": 2, "rooms": 1,
        "guest": {"full_name": "Test Guest", "email": GUEST_EMAIL, "phone": "+2348012345678",
                  "special_requests": "Late arrival"},
    }
    if idempotency_key:
        payload["idempotency_key"] = idempotency_key
    return client.post("/api/bookings", json=payload, headers=headers or GUEST)


def _sandbox(reference: str, outcome: str = "success", headers=None):
    hdrs = headers or GUEST
    r = client.post("/api/payments/sandbox/resolve", json={"reference": reference, "outcome": outcome}, headers=hdrs)
    if r.status_code == 404:
        # Mirror the real UI: initialize payment before the provider callback.
        payment = next((p for p in client.get("/api/customers/payments", headers=hdrs).json()["items"]
                        if p["reference"] == reference), None)
        assert payment, "Unknown payment reference"
        init = client.post("/api/payments/initialize", json={"booking_id": payment["booking_id"]}, headers=hdrs)
        assert init.status_code == 200, init.text
        r = client.post("/api/payments/sandbox/resolve", json={"reference": reference, "outcome": outcome}, headers=hdrs)
    return r


def test_01_catalogue_matches_official_rates():
    r = client.get("/api/apartments")
    assert r.status_code == 200
    items = r.json()["items"]
    assert len(items) == 11
    one = {a["name"] for a in items if a["base_price"] == 120000}
    two = {a["name"] for a in items if a["base_price"] == 170000}
    assert one == {"Rome", "Lisbon", "California", "Casablanca", "Barcelona", "New Jersey", "Istanbul"}
    assert two == {"Paris", "New York", "Dubai", "Tokyo"}


def test_02_unauthorized_admin_access():
    assert client.get("/api/admin/overview").status_code == 401
    assert client.get("/api/admin/overview", headers=GUEST).status_code == 403
    assert client.get("/api/admin/overview", headers=ADMIN).status_code == 200
    assert client.post("/api/bookings", json={}).status_code == 401


def test_03_successful_booking_and_payment():
    r = _book("paris", idempotency_key="test-success-1")
    assert r.status_code == 201, r.text
    b = r.json()
    assert b["status"] == "awaiting_payment"
    assert b["pricing"]["nights"] == 3
    assert b["total"] >= 3 * 170000
    ref = b["payment_reference"]

    init = client.post("/api/payments/initialize", json={"booking_id": b["id"]}, headers=GUEST)
    assert init.status_code == 200, init.text
    assert init.json()["mode"] == "sandbox"

    res = _sandbox(ref, "success")
    assert res.status_code == 200, res.text
    assert res.json()["result"] == "confirmed"
    confirmed = client.get(f"/api/bookings/{b['id']}", headers=GUEST).json()
    assert confirmed["status"] == "confirmed"
    assert confirmed["payment_status"] == "paid"
    assert confirmed["paid_amount"] == confirmed["total"]
    assert client.get(f"/api/bookings/{b['id']}/receipt", headers=GUEST).status_code == 200


def test_04_duplicate_payment_callbacks_are_idempotent():
    r = _book("lisbon", check_in=(date.today() + timedelta(days=60)).isoformat(),
              check_out=(date.today() + timedelta(days=62)).isoformat(), idempotency_key="dup-1")
    assert r.status_code == 201, r.text
    b = r.json()
    # Idempotent booking replay
    assert _book("lisbon", check_in=(date.today() + timedelta(days=60)).isoformat(),
                 check_out=(date.today() + timedelta(days=62)).isoformat(), idempotency_key="dup-1").json()["id"] == b["id"]
    _sandbox(b["payment_reference"], "success")
    first = _sandbox(b["payment_reference"], "success")
    assert first.json().get("result") == "already_paid" or first.json().get("duplicate") is True
    paid_payments = [p for p in client.get("/api/customers/payments", headers=GUEST).json()["items"]
                     if p["reference"] == b["payment_reference"] and p["status"] == "paid"]
    assert len(paid_payments) == 1
    # Signed webhook duplicate event
    raw = json.dumps({"event": "charge.success", "data": {
        "id": "evt_dup_1", "reference": b["payment_reference"], "amount": paid_payments[0]["amount_kobo"],
        "status": "success", "channel": "card"}}).encode()
    sig = hmac.new(settings.webhook_secret.encode(), raw, hashlib.sha512).hexdigest()
    assert client.post("/api/webhooks/paystack", content=raw,
                       headers={"X-Paystack-Signature": "bad"}).status_code == 401
    w1 = client.post("/api/webhooks/paystack", content=raw, headers={"X-Paystack-Signature": sig})
    w2 = client.post("/api/webhooks/paystack", content=raw, headers={"X-Paystack-Signature": sig})
    assert w1.status_code == 200 and w2.status_code == 200


def test_05_overlapping_booking_dates_blocked():
    ci = (date.today() + timedelta(days=80)).isoformat()
    co = (date.today() + timedelta(days=83)).isoformat()
    first = _book("tokyo", ci, co, idempotency_key="overlap-1")
    assert first.status_code == 201, first.text
    # Overlap detected by availability endpoint
    av = client.post("/api/apartments/tokyo/availability", json={"check_in": ci, "check_out": co},
                     params={"guests": 2})
    assert av.json()["available"] is False
    assert len(av.json()["unavailable_nights"]) == 3
    # Overlap rejected at booking creation
    conflict = _book("tokyo", (date.today() + timedelta(days=82)).isoformat(),
                     (date.today() + timedelta(days=85)).isoformat(), idempotency_key="overlap-2")
    assert conflict.status_code == 409
    _sandbox(first.json()["payment_reference"], "success")


def test_06_failed_payment_releases_inventory():
    ci = (date.today() + timedelta(days=95)).isoformat()
    co = (date.today() + timedelta(days=97)).isoformat()
    b = _book("rome", ci, co, idempotency_key="fail-1").json()
    res = _sandbox(b["payment_reference"], "failed")
    assert res.status_code == 200
    assert res.json()["result"] == "failed_released"
    assert client.get(f"/api/bookings/{b['id']}", headers=GUEST).json()["status"] == "cancelled"
    assert client.post("/api/apartments/rome/availability", json={"check_in": ci, "check_out": co}).json()["available"]


def test_07_expired_reservation_releases_hold():
    ci = (date.today() + timedelta(days=110)).isoformat()
    co = (date.today() + timedelta(days=112)).isoformat()
    b = _book("dubai", ci, co, idempotency_key="expire-1").json()
    store = get_store()
    hold = store.get("bookings", b["id"])
    hold["hold_expires_at"] = (date.today() - timedelta(days=1)).isoformat() + "T00:00:00+00:00"
    past = (date.today() - timedelta(days=1)).isoformat() + "T00:00:00+00:00"
    store.set("bookings", b["id"], hold)
    for night in hold["nights"]:
        key = f"dubai:{night}"
        doc = store.get("night_holds", key)
        if doc:
            doc["expires_at"] = past
            store.set("night_holds", key, doc)
    # Sweep via availability search
    av = client.post("/api/apartments/dubai/availability", json={"check_in": ci, "check_out": co})
    assert av.json()["available"] is True
    assert client.get(f"/api/bookings/{b['id']}", headers=GUEST).json()["status"] == "expired"
    assert client.post("/api/payments/initialize", json={"booking_id": b["id"]}, headers=GUEST).status_code == 400


def test_08_price_tampering_is_ignored():
    quote = client.post("/api/apartments/paris/price", json=DATES).json()
    r = client.post("/api/bookings", json={
        **DATES, "apartment_id": "paris", "guests": 2, "rooms": 1, "total": 1, "price": 1,
        "guest": {"full_name": "Test Guest", "email": GUEST_EMAIL, "phone": "+2348012345678"},
    }, headers=GUEST)
    assert r.status_code == 422  # extra forbidden fields
    clean = _book("paris", (date.today() + timedelta(days=130)).isoformat(),
                  (date.today() + timedelta(days=131)).isoformat(), idempotency_key="tamper-1")
    assert clean.status_code == 201
    assert clean.json()["total"] >= 170000
    assert quote["currency"] == "NGN"


def test_09_admin_offline_payment_confirm_checkin_checkout_and_audit():
    b = _book("new-york", (date.today() + timedelta(days=140)).isoformat(),
              (date.today() + timedelta(days=142)).isoformat(), idempotency_key="offline-1").json()
    # Cannot confirm unpaid booking
    r = client.post(f"/api/admin/bookings/{b['id']}/status", json={"status": "confirmed"}, headers=ADMIN)
    assert r.status_code == 400
    off = client.post(f"/api/admin/bookings/{b['id']}/offline-payment", json={
        "amount": b["total"], "method": "Bank Transfer", "reference": "BANK-12345", "note": "Verified receipt",
    }, headers=ADMIN)
    assert off.status_code == 200, off.text
    assert off.json()["booking"]["status"] == "confirmed"
    assert client.post(f"/api/admin/bookings/{b['id']}/status", json={"status": "checked_in"}, headers=ADMIN).status_code == 200
    assert client.post(f"/api/admin/bookings/{b['id']}/status", json={"status": "checked_out"}, headers=ADMIN).status_code == 200
    logs = client.get("/api/admin/audit-logs", headers=ADMIN).json()["items"]
    assert any(l["action"] == "booking.offline_payment" for l in logs)


def test_10_cancellation_request_and_refund():
    ci = (date.today() + timedelta(days=155)).isoformat()
    co = (date.today() + timedelta(days=157)).isoformat()
    b = _book("istanbul", ci, co, idempotency_key="refund-1").json()
    _sandbox(b["payment_reference"], "success")
    req = client.post(f"/api/bookings/{b['id']}/cancel-request", json={"reason": "Change of plans"}, headers=GUEST)
    assert req.status_code == 200
    assert client.get("/api/admin/overview", headers=ADMIN).json()["stats"]["cancellation_requests"] >= 1
    ref = client.post(f"/api/admin/bookings/{b['id']}/refund", json={"reason": "Guest cancellation approved"}, headers=ADMIN)
    assert ref.status_code == 200, ref.text
    assert ref.json()["status"] == "refunded"
    assert client.post("/api/apartments/istanbul/availability", json={"check_in": ci, "check_out": co}).json()["available"]


def test_11_availability_changes_and_filters():
    apt = client.get("/api/apartments/paris").json()
    updated = {k: v for k, v in apt.items() if k not in ("id", "review_count", "rating_avg", "reviews", "created_at")}
    updated["base_price"] = 175000
    u = client.put("/api/admin/apartments/paris", json=updated, headers=ADMIN)
    assert u.status_code == 200, u.text
    assert client.get("/api/apartments/paris").json()["base_price"] == 175000
    assert client.get("/api/apartments", params={"bedrooms": 2, "sort": "price_asc"}).json()["items"][0]["bedrooms"] == 2
    assert client.get("/api/apartments", params={"q": "Casablanca"}).json()["total"] == 1
    updated["base_price"] = 170000
    client.put("/api/admin/apartments/paris", json=updated, headers=ADMIN)


def test_12_signature_and_export_and_contact():
    ci = (date.today() + timedelta(days=170)).isoformat()
    co = (date.today() + timedelta(days=171)).isoformat()
    b = _book("barcelona", ci, co, idempotency_key="export-1").json()
    assert client.post("/api/webhooks/paystack", content=b"{}", headers={"X-Paystack-Signature": "invalid"}).status_code == 401
    csv = client.get("/api/admin/bookings", params={"export": "true"}, headers=ADMIN)
    assert csv.status_code == 200 and "text/csv" in csv.headers["content-type"]
    assert client.post("/api/contact", json={"name": "Jane Doe", "email": "jane@example.com",
                                             "subject": "Airport transfer", "message": "Do you arrange transfers?"}).status_code == 200
    assert client.post("/api/newsletter", json={"email": "jane@example.com"}).status_code == 200
    assert len(client.get("/api/admin/inquiries", headers=ADMIN).json()["items"]) >= 1
