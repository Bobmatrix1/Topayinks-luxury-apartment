"""Authentication and role-based access control on the backend."""
from __future__ import annotations

from typing import Any, Dict, Optional

from fastapi import Depends, HTTPException, Request, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer

from app.auth.security import decode_dev_token, utcnow_iso, verify_firebase_id_token
from app.config import Settings
from app.db.store import Store
from app.deps import get_store, settings_dep

bearer = HTTPBearer(auto_error=False)


def resolve_token(token: str, store: Store, settings: Settings) -> Dict[str, Any]:
    """Accept Firebase ID tokens in production and signed dev JWTs in development."""
    claims = decode_dev_token(token, settings)
    if claims:
        if not settings.DEV_AUTH_ENABLED or settings.ENVIRONMENT == "production":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Development authentication is disabled")
        user = store.get("users", str(claims["email"]).lower())
        if not user or user.get("status") != "active":
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Account unavailable")
        return user

    if settings.FIREBASE_AUTH_ENABLED and settings.using_firestore:
        try:
            fb = verify_firebase_id_token(token, settings)
        except Exception:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired authentication token")
        email = str(fb["email"]).lower()
        user = store.get("users", email)
        if not user:
            user = {
                "id": email, "uid": fb["uid"], "email": email,
                "full_name": (fb.get("firebase_claims", {}).get("name") or email.split("@")[0]),
                "phone": "", "role": "admin" if email in settings.admin_emails_set or fb.get("firebase_claims", {}).get("admin") else "guest",
                "status": "active", "notification_prefs": {"email": True, "sms": False, "offers": True},
                "created_at": utcnow_iso(),
            }
            store.set("users", email, user)
        if user.get("status") != "active":
            raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account suspended")
        return user

    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")


def get_current_user(
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer),
    store: Store = Depends(get_store),
    settings: Settings = Depends(settings_dep),
) -> Dict[str, Any]:
    if not credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Authentication required")
    return resolve_token(credentials.credentials, store, settings)


def get_optional_user(
    request: Request,
    store: Store = Depends(get_store),
    settings: Settings = Depends(settings_dep),
) -> Optional[Dict[str, Any]]:
    header = request.headers.get("Authorization") or ""
    if not header.lower().startswith("bearer "):
        return None
    try:
        return resolve_token(header[7:].strip(), store, settings)
    except HTTPException:
        return None


def require_admin(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if user.get("role") != "admin":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Administrator access required")
    return user


def require_active_user(user: Dict[str, Any] = Depends(get_current_user)) -> Dict[str, Any]:
    if user.get("status") != "active":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Account suspended")
    return user
