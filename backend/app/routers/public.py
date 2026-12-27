"""Public website content, contact form, newsletter, and support channels."""
from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException

from app.auth.security import generate_reference, utcnow_iso
from app.config import Settings
from app.db.store import Store
from app.deps import get_store, settings_dep
from app.models.schemas import InquiryCreate, NewsletterSubscribe
from app.services.notifications import notify

router = APIRouter(prefix="/api", tags=["Public"])


@router.get("/content")
async def get_content(store: Store = Depends(get_store), settings: Settings = Depends(settings_dep)):
    content = store.get("content", "content") or {}
    site = store.get("site_settings", "site_settings") or {}
    return {
        "content": content,
        "settings": {
            k: v for k, v in site.items()
            if k in ("brand_name", "brand_tagline", "brand_motto", "currency", "address", "city",
                     "support_phone", "whatsapp_phone", "support_email", "check_in_time", "check_out_time",
                     "map_embed_url", "map_lat", "map_lng", "nearby_attractions", "payment_mode",
                     "deposit_percent", "hold_minutes")
        },
        "config": settings.public_config(),
    }


@router.post("/contact")
async def contact(payload: InquiryCreate, store: Store = Depends(get_store), settings: Settings = Depends(settings_dep)):
    item = {**payload.model_dump(), "id": generate_reference("INQ"), "status": "new", "created_at": utcnow_iso()}
    store.set("inquiries", item["id"], item)
    await notify(store, settings, event="inquiry_received", audience="admin",
                 title=f"New inquiry · {payload.subject}",
                 body=f"{payload.name} ({payload.email}): {payload.message[:180]}",
                 link="/admin/support")
    await notify(store, settings, event="inquiry_received", audience="user",
                 user_id=None, title="We received your message",
                 body="Our concierge team will respond to your inquiry shortly.",
                 email_to=payload.email, email_template="We Received Your Message",
                 email_data={"Name": payload.name, "Subject": payload.subject})
    return {"message": "Thank you. Our concierge team will be in touch shortly.", "id": item["id"]}


@router.post("/newsletter")
async def newsletter(payload: NewsletterSubscribe, store: Store = Depends(get_store)):
    email = str(payload.email).lower()
    if store.get("subscribers", email):
        return {"message": "You are already subscribed to Topayinks updates."}
    store.set("subscribers", email, {"id": email, "email": email, "subscribed_at": utcnow_iso()})
    return {"message": "Welcome to the Topayinks circle. You are now subscribed."}


@router.get("/health")
async def health():
    return {"status": "ok", "service": "Topayinks API"}
