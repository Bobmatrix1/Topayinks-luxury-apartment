"""Authentication, profile management, and customer notifications."""
from __future__ import annotations

from typing import Any, Dict

from fastapi import APIRouter, Depends, HTTPException, status

from app.auth.dependencies import get_current_user
from app.auth.security import create_dev_token, hash_password, utcnow_iso, verify_password
from app.config import Settings
from app.db.store import Store
from app.deps import get_store, settings_dep
from app.models.schemas import LoginRequest, PasswordChange, ProfileUpdate, RegisterRequest
from app.services.notifications import notify

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


def _public_user(user: Dict[str, Any]) -> Dict[str, Any]:
    return {k: v for k, v in user.items() if k not in ("password_hash",)}


@router.get("/config")
async def auth_config(settings: Settings = Depends(settings_dep)):
    return {
        "dev_auth": settings.DEV_AUTH_ENABLED and settings.ENVIRONMENT != "production",
        "firebase_auth": settings.FIREBASE_AUTH_ENABLED and settings.using_firestore,
        "frontend_url": settings.FRONTEND_URL,
    }


@router.post("/register", status_code=status.HTTP_201_CREATED)
async def register(payload: RegisterRequest, store: Store = Depends(get_store), settings: Settings = Depends(settings_dep)):
    if not (settings.DEV_AUTH_ENABLED and settings.ENVIRONMENT != "production"):
        raise HTTPException(status_code=403, detail="Please register using the secure sign-in provider")
    email = str(payload.email).lower()
    if store.get("users", email):
        raise HTTPException(status_code=409, detail="An account with this email already exists")
    user = {
        "id": email, "uid": email, "email": email,
        "full_name": payload.full_name, "phone": payload.phone,
        "role": "admin" if email in settings.admin_emails_set else "guest",
        "status": "active",
        "password_hash": hash_password(payload.password),
        "notification_prefs": {"email": True, "sms": False, "offers": True},
        "created_at": utcnow_iso(),
    }
    store.set("users", email, user)
    await notify(store, settings, event="registration", audience="user", user_id=email,
                 title="Welcome to Topayinks", body="Your account is ready. We look forward to hosting you.",
                 email_to=email, email_template="Welcome to Topayinks",
                 email_data={"Name": payload.full_name, "Account": email})
    await notify(store, settings, event="new_customer", audience="admin",
                 title="New guest registered", body=f"{payload.full_name} ({email}) created an account.")
    return {"token": create_dev_token(email, email, user["role"], settings), "user": _public_user(user)}


@router.post("/login")
async def login(payload: LoginRequest, store: Store = Depends(get_store), settings: Settings = Depends(settings_dep)):
    if not (settings.DEV_AUTH_ENABLED and settings.ENVIRONMENT != "production"):
        raise HTTPException(status_code=403, detail="Please sign in using the secure sign-in provider")
    email = str(payload.email).lower()
    user = store.get("users", email)
    if not user or not user.get("password_hash") or not verify_password(payload.password, user["password_hash"]):
        raise HTTPException(status_code=401, detail="Invalid email or password")
    if user.get("status") != "active":
        raise HTTPException(status_code=403, detail="This account has been suspended. Please contact support.")
    return {"token": create_dev_token(email, email, user["role"], settings), "user": _public_user(user)}


@router.get("/me")
async def me(user: Dict[str, Any] = Depends(get_current_user)):
    return {"user": _public_user(user)}


@router.patch("/profile")
async def update_profile(payload: ProfileUpdate, user: Dict[str, Any] = Depends(get_current_user),
                         store: Store = Depends(get_store)):
    updates = payload.model_dump(exclude_none=True)
    user.update(updates)
    user["updated_at"] = utcnow_iso()
    store.set("users", user["id"], user)
    return {"user": _public_user(user)}


@router.post("/password")
async def change_password(payload: PasswordChange, user: Dict[str, Any] = Depends(get_current_user),
                          store: Store = Depends(get_store), settings: Settings = Depends(settings_dep)):
    if not user.get("password_hash"):
        raise HTTPException(status_code=400, detail="Password changes are managed by your authentication provider")
    if not verify_password(payload.current_password, user["password_hash"]):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    user["password_hash"] = hash_password(payload.new_password)
    user["updated_at"] = utcnow_iso()
    store.set("users", user["id"], user)
    await notify(store, settings, event="password_changed", audience="user", user_id=user["id"],
                 title="Password updated", body="Your Topayinks account password was changed successfully.",
                 email_to=user["email"], email_template="Password Updated",
                 email_data={"Account": user["email"]})
    return {"message": "Password updated successfully"}


@router.get("/notifications")
async def my_notifications(user: Dict[str, Any] = Depends(get_current_user), store: Store = Depends(get_store)):
    notes = [n for n in store.all("notifications") if n.get("audience") == "user" and n.get("user_id") == user["id"]]
    return {"items": sorted(notes, key=lambda n: n.get("created_at", ""), reverse=True)}


@router.post("/notifications/{notification_id}/read")
async def mark_notification_read(notification_id: str, user: Dict[str, Any] = Depends(get_current_user),
                                 store: Store = Depends(get_store)):
    note = store.get("notifications", notification_id)
    if not note or note.get("user_id") != user["id"]:
        raise HTTPException(status_code=404, detail="Notification not found")
    note["read"] = True
    store.set("notifications", notification_id, note)
    return {"message": "Marked as read"}
