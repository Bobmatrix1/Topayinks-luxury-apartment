"""Admin apartment management, image uploads, and website content management."""
from __future__ import annotations

import hashlib
import io
import os
import re
import time
import uuid
from pathlib import Path
from typing import Any, Dict, Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile

from app.auth.dependencies import require_admin
from app.auth.security import utcnow_iso
from app.config import Settings
from app.db.store import Store
from app.deps import get_store, settings_dep
from app.models.schemas import ApartmentWrite
from app.routers.admin import audit

router = APIRouter(prefix="/api/admin", tags=["Admin Content"])

UPLOAD_DIR = Path(__file__).resolve().parents[2] / "uploads"


def _sniff_image(data: bytes) -> Optional[str]:
    if data[:3] == b"\xff\xd8\xff":
        return "image/jpeg"
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        return "image/png"
    if data[:4] == b"RIFF" and data[8:12] == b"WEBP":
        return "image/webp"
    return None


@router.post("/upload")
async def upload_image(file: UploadFile = File(...),
                       request: Request = None,
                       admin: Dict[str, Any] = Depends(require_admin),
                       settings: Settings = Depends(settings_dep),
                       store: Store = Depends(get_store)):
    data = await file.read()
    if len(data) > settings.MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=413, detail="Image exceeds maximum upload size (5 MB)")
    detected = _sniff_image(data)
    allowed = {t.strip() for t in settings.ALLOWED_IMAGE_TYPES.split(",")}
    if not detected or detected not in allowed:
        raise HTTPException(status_code=400, detail="Only valid JPEG, PNG, or WebP images are accepted")

    if settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET:
        import httpx
        timestamp = str(int(time.time()))
        folder = "topayinks"
        signature = hashlib.sha1(f"folder={folder}&timestamp={timestamp}{settings.CLOUDINARY_API_SECRET}".encode()).hexdigest()
        with httpx.Client(timeout=30.0) as client:
            resp = client.post(
                f"https://api.cloudinary.com/v1_1/{settings.CLOUDINARY_CLOUD_NAME}/image/upload",
                data={"api_key": settings.CLOUDINARY_API_KEY, "timestamp": timestamp,
                      "folder": folder, "signature": signature},
                files={"file": (file.filename or "image", data, detected)},
            )
            if resp.status_code >= 400:
                raise HTTPException(status_code=502, detail="Image upload to Cloudinary failed")
            result = resp.json()
            url = result["secure_url"]
    else:
        if settings.ENVIRONMENT == "production":
            raise HTTPException(status_code=503, detail="Configure Cloudinary credentials for production image uploads")
        UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
        ext = detected.split("/")[1].replace("jpeg", "jpg")
        name = f"{uuid.uuid4().hex}.{ext}"
        (UPLOAD_DIR / name).write_bytes(data)
        url = f"/uploads/{name}"
    audit(store, admin, "media.upload", url, {"filename": file.filename, "size": len(data)}, request)
    return {"url": url}


@router.get("/apartments")
async def admin_apartments(admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    items = sorted(store.all("apartments"), key=lambda a: a.get("name", ""))
    return {"items": items}


@router.post("/apartments", status_code=201)
async def create_apartment(payload: ApartmentWrite, request: Request,
                           admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    slug = payload.id or re.sub(r"[^a-z0-9]+", "-", payload.name.lower()).strip("-")
    if store.get("apartments", slug):
        raise HTTPException(status_code=409, detail="An apartment with this ID already exists")
    apt = {**payload.model_dump(), "id": slug, "designation": payload.designation,
           "created_at": utcnow_iso(), "updated_at": utcnow_iso()}
    store.set("apartments", slug, apt)
    audit(store, admin, "apartment.create", slug, {"name": apt["name"], "base_price": apt["base_price"]}, request)
    return apt


@router.put("/apartments/{apartment_id}")
async def update_apartment(apartment_id: str, payload: ApartmentWrite, request: Request,
                           admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    existing = store.get("apartments", apartment_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Apartment not found")
    apt = {**existing, **payload.model_dump(exclude={"id"}), "id": apartment_id, "updated_at": utcnow_iso()}
    store.set("apartments", apartment_id, apt)
    audit(store, admin, "apartment.update", apartment_id, {"name": apt["name"], "active": apt["active"]}, request)
    return apt


@router.delete("/apartments/{apartment_id}")
async def delete_apartment(apartment_id: str, request: Request, hard: bool = False,
                           admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    existing = store.get("apartments", apartment_id)
    if not existing:
        raise HTTPException(status_code=404, detail="Apartment not found")
    if hard:
        store.delete("apartments", apartment_id)
        action = "apartment.delete"
    else:
        existing["active"] = False
        existing["updated_at"] = utcnow_iso()
        store.set("apartments", apartment_id, existing)
        action = "apartment.deactivate"
    audit(store, admin, action, apartment_id, {"hard": hard}, request)
    return {"message": "Apartment removed" if hard else "Apartment deactivated"}


@router.patch("/content")
async def update_content(payload: Dict[str, Any], request: Request,
                         admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    """Update homepage banners, copy, testimonials, offers, FAQs, contact details, policies."""
    doc = store.get("content", "content") or {"id": "content"}
    for key, value in payload.items():
        if key in ("id", "password_hash"):
            continue
        if isinstance(value, dict) and isinstance(doc.get(key), dict):
            doc[key] = {**doc[key], **value}
        else:
            doc[key] = value
    store.set("content", "content", doc)
    audit(store, admin, "content.update", "content", {"sections": list(payload.keys())}, request)
    return doc


@router.patch("/settings")
async def update_settings(payload: Dict[str, Any], request: Request,
                          admin: Dict[str, Any] = Depends(require_admin), store: Store = Depends(get_store)):
    """Update payment mode, deposit %, hold minutes, contact details, map, discounts."""
    allowed = {"address", "city", "support_phone", "whatsapp_phone", "support_email", "map_embed_url",
               "map_lat", "map_lng", "payment_mode", "deposit_percent", "balance_due_hours_before_checkin",
               "hold_minutes", "long_stay_discounts", "service_fee_percent", "weekend_days",
               "weekend_multiplier", "nearby_attractions", "check_in_time", "check_out_time"}
    doc = store.get("site_settings", "site_settings") or {"id": "site_settings"}
    updates = {k: v for k, v in payload.items() if k in allowed}
    if "payment_mode" in updates and updates["payment_mode"] not in ("full", "deposit"):
        raise HTTPException(status_code=400, detail="payment_mode must be 'full' or 'deposit'")
    doc.update(updates)
    store.set("site_settings", "site_settings", doc)
    audit(store, admin, "settings.update", "site_settings", {"fields": list(updates.keys())}, request)
    return doc
