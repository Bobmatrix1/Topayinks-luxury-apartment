"""Tests for the single-page management intake form and Telegram delivery."""
from __future__ import annotations

import io
import json
import os
import tempfile

os.environ["ENVIRONMENT"] = "development"
os.environ["LOCAL_DATA_FILE"] = os.path.join(tempfile.gettempdir(), "topayinks_intake_test_db.json")
os.environ["DEV_JWT_SECRET"] = "test-only-secret-at-least-32-characters"
os.environ["RATE_LIMIT_PER_MINUTE"] = "10000"
os.environ["PAYSTACK_SECRET_KEY"] = ""
os.environ["PAYSTACK_WEBHOOK_SECRET"] = "test_webhook_secret_only"
os.environ["TELEGRAM_BOT_TOKEN"] = ""
os.environ["TELEGRAM_CHAT_ID"] = ""
if os.path.exists(os.environ["LOCAL_DATA_FILE"]):
    os.remove(os.environ["LOCAL_DATA_FILE"])

from fastapi.testclient import TestClient  # noqa: E402
from app.config import get_settings  # noqa: E402
from app.deps import get_store  # noqa: E402
get_settings.cache_clear()
get_store.cache_clear()
from app.main import app  # noqa: E402
from app.services import telegram  # noqa: E402

client = TestClient(app)
ADMIN = {
    "Authorization": "Bearer " + client.post("/api/auth/login", json={
        "email": get_settings().SEED_ADMIN_EMAIL,
        "password": get_settings().SEED_ADMIN_PASSWORD,
    }).json()["token"]
}

BANK = json.loads(open(os.path.join(os.path.dirname(__file__), "..", "..", "docs", "form-questions.json"), encoding="utf-8").read())


def _submit(answers=None, files=None):
    payload = {
        "submitted_by": "Property Manager",
        "answers": answers or {"brand_name": "Topayinks Luxury Apartments", "apt::Paris::apt_name": "Paris"},
        "rooms": ["Paris"],
        "form_spec": BANK,
    }
    data = {"payload": json.dumps(payload), "file_meta": json.dumps([{"label": "Hero photo"}] if files else [])}
    return client.post("/api/intake/submit", data=data, files=files or [])


def test_intake_unconfigured_still_saves():
    r = _submit()
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["saved"] is True
    assert body["telegram_sent"] is False
    assert body["telegram_configured"] is False
    assert client.get("/api/admin/intake").status_code == 401
    assert client.get("/api/admin/intake", headers=ADMIN).json()["items"][0]["id"] == body["submission_id"]


def test_intake_sends_to_telegram_with_files(monkeypatch):
    monkeypatch.setattr(telegram, "configured", lambda s: True)
    calls = []

    def fake_post(settings, method, data=None, files=None, timeout=40.0):
        calls.append((method, data, files))
        return {"ok": True, "result": {"message_id": len(calls)}}

    monkeypatch.setattr(telegram, "_post", fake_post)
    # Minimal valid PNG header bytes
    png = b"\x89PNG\r\n\x1a\n" + b"\x00" * 64
    r = _submit(files=[("files", ("hero.png", png, "image/png"))])
    assert r.status_code == 200, r.text
    body = r.json()
    assert body["telegram_sent"] is True
    assert body["telegram_messages"] >= 1
    assert body["telegram_files"] == 1
    assert any(c[0] == "sendMessage" for c in calls)
    # Images are sent as documents to preserve original full resolution (no Telegram compression).
    assert any(c[0] == "sendDocument" for c in calls)


def test_admin_applies_current_prices_from_intake():
    answers = {
        "brand_name": "Topayinks Luxury Apartments",
        "apt::Paris::apt_base_price": "215000",
        "apt::Paris::apt_weekend_price": "245000",
        "apt::Rome::apt_base_price": "145000",
    }
    r = _submit(answers=answers)
    assert r.status_code == 200
    sub_id = r.json()["submission_id"]
    # Public submission must never change live prices
    assert client.get("/api/apartments/paris").json()["base_price"] != 215000
    # Admin-only apply
    assert client.post(f"/api/admin/intake/{sub_id}/apply-prices").status_code == 401
    from app.deps import get_store
    store = get_store()
    before = {k: dict(store.get("apartments", k)) for k in ("paris", "rome")}
    try:
        applied = client.post(f"/api/admin/intake/{sub_id}/apply-prices", headers=ADMIN)
        assert applied.status_code == 200, applied.text
        assert applied.json()["applied"] == 2
        assert client.get("/api/apartments/paris").json()["base_price"] == 215000
        assert client.get("/api/apartments/rome").json()["base_price"] == 145000
        logs = client.get("/api/admin/audit-logs", headers=ADMIN).json()["items"]
        assert any(l["action"] == "intake.apply_prices" for l in logs)
    finally:
        for k, doc in before.items():
            store.set("apartments", k, doc)


def test_intake_accepts_documents_and_chunks_long_text():
    r = _submit(files=[("files", ("brochure.pdf", b"%PDF-1.4 sample", "application/pdf"))])
    assert r.status_code == 200, r.text
    long_text = "\n".join(f"Line {i}: information about Topayinks property" for i in range(400))
    chunks = telegram.chunk_text(long_text)
    assert len(chunks) > 1
    assert all(len(c) <= telegram.MAX_MESSAGE_CHARS for c in chunks)
