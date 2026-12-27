"""Management intake form submissions → Telegram delivery + audit storage."""
from __future__ import annotations

import json
import logging
import re
from typing import Any, Dict, List, Tuple

from fastapi import APIRouter, Depends, HTTPException, Request

from app.auth.dependencies import require_admin
from app.auth.security import generate_reference, utcnow_iso
from app.config import Settings
from app.db.store import Store
from app.deps import get_store, settings_dep
from app.routers.admin_content import _sniff_image
from app.services.telegram import configured, deliver_to_telegram, format_submission

log = logging.getLogger("topayinks.intake")
router = APIRouter(prefix="/api", tags=["Intake"])

MAX_FILES = 40


@router.post("/intake/submit")
async def submit_intake(request: Request,
                        store: Store = Depends(get_store),
                        settings: Settings = Depends(settings_dep)):
    try:
        form = await request.form()
    except Exception:
        raise HTTPException(status_code=400, detail="Malformed form submission")

    raw_payload = form.get("payload")
    if not raw_payload or not isinstance(raw_payload, str):
        raise HTTPException(status_code=400, detail="Missing form payload")
    try:
        payload = json.loads(raw_payload)
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid form payload")

    if not isinstance(payload, dict) or not isinstance(payload.get("answers"), dict):
        raise HTTPException(status_code=400, detail="Invalid answers structure")

    try:
        file_meta = json.loads(str(form.get("file_meta") or "[]"))
    except Exception:
        file_meta = []

    uploads = [v for k, v in form.multi_items() if k == "files" and hasattr(v, "read")]
    if len(uploads) > MAX_FILES:
        raise HTTPException(status_code=413, detail=f"Maximum {MAX_FILES} attachments per submission")

    telegram_files: List[Tuple[str, bytes, str, str]] = []
    file_records: List[Dict[str, Any]] = []
    total_bytes = 0
    for idx, upload in enumerate(uploads):
        data = await upload.read()
        total_bytes += len(data)
        if total_bytes > settings.INTAKE_MAX_UPLOAD_BYTES or len(data) > 9 * 1024 * 1024:
            raise HTTPException(status_code=413, detail="Attachments exceed size limit")
        meta = file_meta[idx] if idx < len(file_meta) else {}
        filename = (upload.filename or "attachment")[:180]
        ctype = upload.content_type or "application/octet-stream"
        sniffed = _sniff_image(data)
        if sniffed and not ctype.startswith("image/"):
            ctype = sniffed
        if sniffed and sniffed not in {t.strip() for t in settings.ALLOWED_IMAGE_TYPES.split(",")}:
            raise HTTPException(status_code=400, detail="Only JPEG, PNG and WebP images are accepted")
        label = str(meta.get("label") or "Attachment")[:160]
        telegram_files.append((label, data, filename, ctype))
        file_records.append({"label": label, "filename": filename, "content_type": ctype, "size": len(data),
                             "room": meta.get("room")})

    submission_id = generate_reference("FORM")
    created_at = utcnow_iso()
    answers = payload.get("answers") or {}
    form_spec = payload.get("form_spec") or {}
    text = format_submission(payload, submission_id, {"created_at": created_at, "source": "Website"})
    result = await deliver_to_telegram(settings, text, telegram_files)

    record = {
        "id": submission_id, "created_at": created_at,
        "submitted_by": str(payload.get("submitted_by") or "Management"),
        "contact": str(payload.get("contact") or ""),
        "answers": answers, "rooms": payload.get("rooms") or [],
        "files": file_records,
        "telegram": {k: v for k, v in result.items() if k != "errors"},
        "telegram_errors": result.get("errors") or [],
        "summary": text[:20000],
    }
    store.set("intake_submissions", submission_id, record)
    log.info("Intake submission %s stored | telegram=%s | files=%d",
             submission_id, result.get("sent"), len(file_records))
    return {
        "submission_id": submission_id,
        "saved": True,
        "telegram_sent": bool(result.get("sent")),
        "telegram_messages": result.get("messages", 0),
        "telegram_files": result.get("files", 0),
        "telegram_configured": configured(settings),
        "telegram_reason": result.get("reason"),
        "telegram_errors": result.get("errors") or [],
    }


@router.get("/admin/intake")
async def list_intake_submissions(admin: Dict[str, Any] = Depends(require_admin),
                                  store: Store = Depends(get_store),
                                  settings: Settings = Depends(settings_dep)):
    items = sorted(store.all("intake_submissions"), key=lambda x: x.get("created_at", ""), reverse=True)
    return {
        "items": [{k: v for k, v in item.items() if k != "summary"} for item in items],
        "telegram_configured": configured(settings),
    }


@router.get("/admin/intake/{submission_id}")
async def get_intake_submission(submission_id: str, admin: Dict[str, Any] = Depends(require_admin),
                                store: Store = Depends(get_store)):
    item = store.get("intake_submissions", submission_id)
    if not item:
        raise HTTPException(status_code=404, detail="Submission not found")
    return item


@router.post("/admin/intake/{submission_id}/apply-prices")
async def apply_intake_prices(submission_id: str, request: Request,
                              admin: Dict[str, Any] = Depends(require_admin),
                              store: Store = Depends(get_store)):
    """Apply CURRENT room prices from an intake submission to live apartment listings.

    Public form submissions can never modify prices directly — only an authenticated
    administrator may trigger this, and every change is audit-logged.
    """
    from app.auth.security import utcnow_iso
    from app.routers.admin import audit

    submission = store.get("intake_submissions", submission_id)
    if not submission:
        raise HTTPException(status_code=404, detail="Submission not found")
    answers = submission.get("answers") or {}
    updates: List[Dict[str, Any]] = []

    for key, raw in answers.items():
        if not key.startswith("apt::") or not key.endswith("::apt_base_price"):
            continue
        parts = key.split("::")
        if len(parts) != 3:
            continue
        room = parts[1]
        apt_id = re.sub(r"[^a-z0-9]+", "-", room.lower()).strip("-")
        apt = store.get("apartments", apt_id)
        if not apt:
            continue
        try:
            base = float(str(raw).replace(",", "").strip())
        except ValueError:
            raise HTTPException(status_code=400, detail=f"Invalid price for {room}: {raw}")
        if base <= 0 or base > 100_000_000:
            raise HTTPException(status_code=400, detail=f"Price out of range for {room}")
        wk_raw = str(answers.get(f"apt::{room}::apt_weekend_price") or "").replace(",", "").strip()
        weekend = None
        if wk_raw:
            try:
                weekend = float(wk_raw)
            except ValueError:
                raise HTTPException(status_code=400, detail=f"Invalid weekend price for {room}")
            if weekend <= 0 or weekend > 100_000_000:
                raise HTTPException(status_code=400, detail=f"Weekend price out of range for {room}")
        updates.append({"id": apt_id, "name": apt.get("name", room),
                        "old_base": float(apt["base_price"]), "base_price": round(base, 2),
                        "old_weekend": apt.get("weekend_price"), "weekend_price": round(weekend, 2) if weekend else None})

    if not updates:
        raise HTTPException(status_code=400, detail="This submission has no room prices to apply")

    async with store.transaction() as tx:
        for u in updates:
            apt = tx.get("apartments", u["id"])
            apt["base_price"] = u["base_price"]
            if u["weekend_price"] is not None:
                apt["weekend_price"] = u["weekend_price"]
            apt["updated_at"] = utcnow_iso()
            tx.set("apartments", u["id"], apt)
    audit(store, admin, "intake.apply_prices", submission_id, {"updates": updates}, request)
    return {"applied": len(updates), "updates": updates}
