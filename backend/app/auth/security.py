"""Password hashing, dev JWT issuance/verification, and Firebase ID token verification."""
from __future__ import annotations

import base64
import hashlib
import hmac
import json
import os
import secrets
import time
from datetime import datetime, timezone
from typing import Any, Dict, Optional

import jwt

from app.config import Settings


def hash_password(password: str) -> str:
    salt = secrets.token_bytes(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, 240_000)
    return f"pbkdf2_sha256$240000${base64.b64encode(salt).decode()}${base64.b64encode(dk).decode()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        alg, rounds, salt_b64, hash_b64 = stored.split("$")
        if alg != "pbkdf2_sha256":
            return False
        dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), base64.b64decode(salt_b64), int(rounds))
        return hmac.compare_digest(dk, base64.b64decode(hash_b64))
    except Exception:
        return False


def create_dev_token(uid: str, email: str, role: str, settings: Settings) -> str:
    now = int(time.time())
    payload = {
        "sub": uid,
        "email": email,
        "role": role,
        "iat": now,
        "exp": now + settings.JWT_EXPIRE_MINUTES * 60,
        "iss": "topayinks-dev-auth",
        "auth_type": "dev",
    }
    return jwt.encode(payload, settings.DEV_JWT_SECRET, algorithm="HS256")


def decode_dev_token(token: str, settings: Settings) -> Optional[Dict[str, Any]]:
    try:
        payload = jwt.decode(token, settings.DEV_JWT_SECRET, algorithms=["HS256"], issuer="topayinks-dev-auth")
        if payload.get("auth_type") != "dev":
            return None
        return payload
    except jwt.PyJWTError:
        return None


def verify_firebase_id_token(token: str, settings: Settings) -> Dict[str, Any]:
    """Verify a Firebase Auth ID token using the Admin SDK (signature, expiry, audience)."""
    from firebase_admin import auth as fb_auth

    decoded = fb_auth.verify_id_token(token, check_revoked=True)
    return {
        "uid": decoded["uid"],
        "email": decoded.get("email", ""),
        "email_verified": bool(decoded.get("email_verified")),
        "firebase_claims": decoded,
    }


def generate_reference(prefix: str = "TPY") -> str:
    alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"
    suffix = "".join(secrets.choice(alphabet) for _ in range(8))
    return f"{prefix}-{suffix}"


def utcnow_iso() -> str:
    return datetime.now(timezone.utc).isoformat()
