"""Telegram Bot API delivery for the management intake form."""
from __future__ import annotations

import html
import logging
from typing import Any, Dict, List, Optional, Tuple

import httpx

from app.config import Settings

log = logging.getLogger("topayinks.telegram")

MAX_MESSAGE_CHARS = 3800  # Telegram limit is 4096; leave headroom for headers
TELEGRAM_API = "https://api.telegram.org"


class TelegramError(Exception):
    pass


def configured(settings: Settings) -> bool:
    return bool(settings.TELEGRAM_BOT_TOKEN and settings.TELEGRAM_CHAT_ID)


def _escape(text: Any) -> str:
    return html.escape(str(text or ""), quote=False)


def _base_url(settings: Settings) -> str:
    return f"{TELEGRAM_API}/bot{settings.TELEGRAM_BOT_TOKEN}"


def chunk_text(text: str, limit: int = MAX_MESSAGE_CHARS) -> List[str]:
    """Split long plain/HTML text on line boundaries without breaking HTML entities badly."""
    if len(text) <= limit:
        return [text]
    chunks: List[str] = []
    current = ""
    for line in text.split("\n"):
        if len(current) + len(line) + 1 > limit and current:
            chunks.append(current.rstrip())
            current = ""
        # Long single line (rare) — hard split
        while len(line) > limit:
            if current:
                chunks.append(current.rstrip())
                current = ""
            chunks.append(line[:limit])
            line = line[limit:]
        current += line + "\n"
    if current.strip():
        chunks.append(current.rstrip())
    return chunks


def format_submission(payload: Dict[str, Any], submission_id: str,
                      meta: Dict[str, Any]) -> str:
    """Render a readable, HTML-formatted Telegram report of all answers."""
    parts: List[str] = [
        f"🏛️ <b>TOPAYINKS — MANAGEMENT INFORMATION FORM</b>",
        f"📌 Submission: <code>{_escape(submission_id)}</code>",
        f"🕒 {_escape(meta.get('created_at', ''))} · {_escape(meta.get('source', 'Website'))}",
        "",
    ]
    answers = payload.get("answers") or {}
    form_spec = payload.get("form_spec") or {}
    total_q = 0
    answered_q = 0

    for form in form_spec.get("forms", []):
        is_apt = form.get("key") == "apartment"
        parts.append(f"\n{'🏢' if is_apt else '📋'} <b>{_escape(form['title'].split(' — ')[-1])}</b>")
        if is_apt:
            parts.append("")

        for sec in form.get("sections", []):
            sec_lines: List[str] = []
            for q in sec.get("questions", []):
                total_q += 1
                val = answers.get(q["id"])
                if isinstance(val, str):
                    val = val.strip()
                if val:
                    answered_q += 1
                if q.get("type") == "FILE_UPLOAD":
                    continue  # files are sent as messages after the text
                shown = val if val else "—"
                sec_lines.append(f"• <b>{_escape(q['prompt'])}</b>: {_escape(shown)}")

            if is_apt:
                # Per-room sections are grouped by room in answers; handled below
                continue
            if sec_lines:
                parts.append(f"\n<b>{_escape(sec['title'])}</b>")
                parts.extend(sec_lines)

    # Apartment answers are keyed as `apt::{room}::{qid}`
    apt_spec = next((f for f in form_spec.get("forms", []) if f.get("key") == "apartment"), None)
    if apt_spec:
        parts.append("\n🛏️ <b>APARTMENT-BY-APARTMENT DETAILS</b>")
        for room in payload.get("rooms", []):
            room_ans = answers.get(f"apt::{room}::__answers__") or {}
            room_lines = []
            for sec in apt_spec.get("sections", []):
                for q in sec.get("questions", []):
                    if q.get("type") == "FILE_UPLOAD":
                        continue
                    total_q += 1
                    val = str(room_ans.get(q["id"]) or "").strip()
                    if val:
                        answered_q += 1
                    room_lines.append(f"  • <b>{_escape(q['prompt'])}</b>: {_escape(val or '—')}")
            parts.append(f"\n<b>🏠 {_escape(room)}</b>")
            parts.extend(room_lines)

    files = payload.get("files") or []
    if files:
        parts.append(f"\n📎 <b>{len(files)} attachment(s)</b> — sent separately below.")

    header = f"✅ <b>Answers: {answered_q}/{total_q}</b> · 📎 {len(files)} files\n"
    return header + "\n".join(parts)


def _post(settings: Settings, method: str, data: Optional[dict] = None,
          files: Optional[dict] = None, timeout: float = 40.0) -> Dict[str, Any]:
    url = f"{_base_url(settings)}/{method}"
    with httpx.Client(timeout=timeout) as client:
        resp = client.post(url, data=data, files=files) if files else client.post(url, data=data)
    try:
        body = resp.json()
    except Exception:
        raise TelegramError("Telegram returned an unreadable response")
    if resp.status_code >= 400 or not body.get("ok"):
        desc = (body.get("description") or f"HTTP {resp.status_code}").replace(settings.TELEGRAM_BOT_TOKEN or "", "***")
        raise TelegramError(f"Telegram API error: {desc}")
    return body


async def deliver_to_telegram(settings: Settings, text: str,
                              files: List[Tuple[str, bytes, str, Optional[str]]]) -> Dict[str, Any]:
    """Send formatted text chunks + files to the configured Telegram chat.

    files: list of (field_label, file_bytes, filename, content_type)
    """
    if not configured(settings):
        return {"sent": False, "reason": "TELEGRAM_BOT_TOKEN or TELEGRAM_CHAT_ID is not configured",
                "messages": 0, "files": 0}

    import asyncio

    sent_messages = 0
    sent_files = 0
    errors: List[str] = []

    def _run() -> Dict[str, Any]:
        nonlocal sent_messages, sent_files
        chunks = chunk_text(text)
        for i, chunk in enumerate(chunks):
            prefix = f"<b>Part {i + 1}/{len(chunks)}</b>\n" if len(chunks) > 1 else ""
            try:
                _post(settings, "sendMessage", {
                    "chat_id": settings.TELEGRAM_CHAT_ID,
                    "text": prefix + chunk,
                    "parse_mode": "HTML",
                    "disable_web_page_preview": "true",
                })
                sent_messages += 1
            except TelegramError as exc:
                errors.append(str(exc))

        # Send as documents to preserve original full resolution (sendPhoto compresses).
        for label, data, filename, ctype in files:
            method = "sendDocument"
            field = "document"
            caption = _escape(f"📎 {label}: {filename}")[:1000]
            try:
                _post(settings, method,
                      data={"chat_id": settings.TELEGRAM_CHAT_ID, "caption": caption},
                      files={field: (filename, data, ctype or "application/octet-stream")})
                sent_files += 1
            except TelegramError as exc:
                errors.append(f"{filename}: {exc}")
        return {"sent": sent_messages > 0 or sent_files > 0, "messages": sent_messages,
                "files": sent_files, "errors": errors}

    return await asyncio.to_thread(_run)
