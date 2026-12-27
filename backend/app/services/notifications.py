"""Transactional email + in-app notification centre."""
from __future__ import annotations

import asyncio
import logging
import smtplib
from email.message import EmailMessage
from typing import Any, Dict, Optional

import httpx

from app.auth.security import generate_reference, utcnow_iso
from app.config import Settings
from app.db.store import Store

log = logging.getLogger("topayinks.notifications")


def _render(template: str, data: Dict[str, Any]) -> str:
    rows = "".join(f"<tr><td style='padding:8px 0;color:#5b5052'>{k}</td><td style='padding:8px 0;text-align:right;font-weight:600;color:#231f20'>{v}</td></tr>"
                   for k, v in data.items() if v is not None)
    brand = "Topayinks Luxury Apartments"
    return f"""<!doctype html><html><body style="margin:0;background:#f7f4ef;font-family:Georgia,serif;color:#231f20">
<div style="max-width:600px;margin:32px auto;background:#ffffff;border:1px solid #e8dfd2;border-radius:18px;overflow:hidden">
 <div style="background:#5c1f2e;color:#f6efe6;padding:28px 32px">
   <div style="font-family:'Old English Text MT','Cloister Black',Georgia,serif;font-size:30px;font-weight:normal">Topayinks</div>
   <div style="font-size:11px;letter-spacing:3px;text-transform:uppercase;color:#d9bd86">Luxury Apartments</div>
 </div>
 <div style="padding:32px">
   <h1 style="margin:0 0 16px;font-size:24px;color:#5c1f2e">{template}</h1>
   <p style="line-height:1.7;color:#4b4244">Thank you for choosing {brand}. A higher quality of living.</p>
   <table style="width:100%;border-collapse:collapse;margin:20px 0;font-family:Arial,sans-serif;font-size:14px">{rows}</table>
   <p style="line-height:1.6;color:#4b4244;font-size:13px">For assistance, reply to this email or contact our 24/7 concierge desk.</p>
 </div>
 <div style="background:#f7f4ef;padding:18px 32px;font-size:11px;color:#8a7f80;font-family:Arial,sans-serif">© Topayinks Luxury Apartments · Your Comfort. Your Space. Your Stay.</div>
</div></body></html>"""


def _send_email_sync(settings: Settings, to: str, subject: str, html: str) -> str:
    """Deliver via Resend or SMTP; returns delivery channel identifier."""
    if settings.RESEND_API_KEY:
        with httpx.Client(timeout=15.0) as client:
            resp = client.post(
                "https://api.resend.com/emails",
                headers={"Authorization": f"Bearer {settings.RESEND_API_KEY}"},
                json={"from": settings.RESEND_FROM, "to": [to], "subject": subject, "html": html},
            )
            resp.raise_for_status()
        return "resend"
    if settings.SMTP_HOST:
        msg = EmailMessage()
        msg["From"] = settings.SMTP_FROM
        msg["To"] = to
        msg["Subject"] = subject
        msg.set_content("Please view this message in an HTML-capable email client.")
        msg.add_alternative(html, subtype="html")
        with smtplib.SMTP(settings.SMTP_HOST, settings.SMTP_PORT, timeout=15) as smtp:
            if settings.SMTP_USE_TLS:
                smtp.starttls()
            if settings.SMTP_USER and settings.SMTP_PASSWORD:
                smtp.login(settings.SMTP_USER, settings.SMTP_PASSWORD)
            smtp.send_message(msg)
        return "smtp"
    return "outbox"


async def send_email(store: Store, settings: Settings, to: str, subject: str,
                     template_title: str, data: Dict[str, Any]) -> Dict[str, Any]:
    html = _render(template_title, data)
    channel = "outbox"
    error = None
    try:
        channel = await asyncio.to_thread(_send_email_sync, settings, to, subject, html)
    except Exception as exc:  # never fail a booking because email delivery failed
        log.warning("Email delivery failed for %s: %s", to, exc)
        error = str(exc)
    record = {
        "id": generate_reference("MAIL"),
        "to": to,
        "subject": subject,
        "html": html,
        "channel": channel,
        "error": error,
        "created_at": utcnow_iso(),
    }
    store.set("email_outbox", record["id"], record)
    return record


async def notify(store: Store, settings: Settings, *, event: str, title: str, body: str,
                 audience: str = "admin", user_id: Optional[str] = None, link: Optional[str] = None,
                 email_to: Optional[str] = None, email_template: Optional[str] = None,
                 email_data: Optional[Dict[str, Any]] = None) -> None:
    note = {
        "id": generate_reference("NTF"),
        "event": event,
        "title": title,
        "body": body,
        "audience": audience,
        "user_id": user_id,
        "link": link,
        "read": False,
        "created_at": utcnow_iso(),
    }
    store.set("notifications", note["id"], note)
    if email_to:
        await send_email(store, settings, email_to, title, email_template or title, email_data or {"Details": body})


async def upcoming_checkin_digest(store: Store, settings: Settings) -> None:
    """Send a reminder 24 hours before check-in for confirmed bookings."""
    from datetime import date, timedelta
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    for booking in store.query("bookings", status="confirmed", check_in=tomorrow):
        await notify(
            store, settings,
            event="upcoming_checkin", audience="user", user_id=booking.get("user_id"),
            title="Your Topayinks stay is tomorrow",
            body=f"Booking {booking['reference']} at {booking['apartment_name']} begins tomorrow. Check-in from {booking.get('check_in_time', '14:00')}.",
            link="/dashboard",
            email_to=booking["guest"]["email"],
            email_data={"Booking": booking["reference"], "Residence": booking["apartment_name"],
                        "Check-in": booking["check_in"], "Check-out": booking["check_out"]},
        )
