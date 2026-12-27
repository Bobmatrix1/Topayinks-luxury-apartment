"""Environment-driven configuration. Never commit real secrets."""
from __future__ import annotations

import json
import os
from functools import lru_cache
from pathlib import Path
from typing import List, Optional

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=str(Path(__file__).resolve().parents[1] / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Topayinks Luxury Apartments"
    ENVIRONMENT: str = "development"  # development | production
    FRONTEND_URL: str = "http://localhost:5173"
    CORS_ORIGINS: str = "http://localhost:5173,http://localhost:4173,http://127.0.0.1:5173,http://127.0.0.1:5174"
    API_PREFIX: str = "/api"

    # Database: Firestore in production; local JSON store for development/testing.
    FIREBASE_PROJECT_ID: Optional[str] = None
    FIREBASE_CREDENTIALS_JSON: Optional[str] = None  # full service-account JSON string
    FIREBASE_CREDENTIALS_PATH: Optional[str] = None  # path to service-account JSON
    FIRESTORE_DATABASE: str = "(default)"
    LOCAL_DATA_FILE: str = str(Path(__file__).resolve().parents[1] / "data" / "local_db.json")

    # Authentication
    FIREBASE_AUTH_ENABLED: bool = False  # set true once Firebase Auth is configured
    DEV_AUTH_ENABLED: bool = True        # MUST be false in production
    DEV_JWT_SECRET: str = "change-me-in-dev-only-jwt-secret-32-chars-min"
    JWT_EXPIRE_MINUTES: int = 60 * 12
    ADMIN_EMAILS: str = ""               # comma-separated Firebase emails granted admin role
    SEED_ADMIN_EMAIL: str = "admin@topayinks.com"
    SEED_ADMIN_PASSWORD: str = "ChangeMeAdmin#2026"

    # Paystack
    PAYSTACK_SECRET_KEY: Optional[str] = None
    PAYSTACK_PUBLIC_KEY: Optional[str] = None
    PAYSTACK_WEBHOOK_SECRET: Optional[str] = None  # defaults to PAYSTACK_SECRET_KEY
    PAYSTACK_BASE_URL: str = "https://api.paystack.co"
    DEV_PAYMENTS_ENABLED: bool = True    # MUST be false in production
    PAYMENT_MODE: str = "full"           # full | deposit
    DEPOSIT_PERCENT: int = 50
    BALANCE_DUE_HOURS_BEFORE_CHECKIN: int = 48
    HOLD_MINUTES: int = 30

    # Email delivery (SMTP or Resend). When unset, emails are stored in the admin outbox.
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: int = 587
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM: str = "Topayinks Luxury Apartments <reservations@topayinks.com>"
    SMTP_USE_TLS: bool = True
    RESEND_API_KEY: Optional[str] = None
    RESEND_FROM: str = "Topayinks <reservations@topayinks.com>"

    # Telegram delivery for management intake form
    TELEGRAM_BOT_TOKEN: Optional[str] = None
    TELEGRAM_CHAT_ID: Optional[str] = None
    INTAKE_MAX_UPLOAD_BYTES: int = 25 * 1024 * 1024

    # Security / operations
    RATE_LIMIT_PER_MINUTE: int = 120
    MAX_UPLOAD_BYTES: int = 5 * 1024 * 1024
    ALLOWED_IMAGE_TYPES: str = "image/jpeg,image/png,image/webp"
    CLOUDINARY_CLOUD_NAME: Optional[str] = None
    CLOUDINARY_API_KEY: Optional[str] = None
    CLOUDINARY_API_SECRET: Optional[str] = None

    @property
    def cors_origins_list(self) -> List[str]:
        return [o.strip() for o in self.CORS_ORIGINS.split(",") if o.strip()]

    @property
    def admin_emails_set(self) -> set[str]:
        return {e.strip().lower() for e in self.ADMIN_EMAILS.split(",") if e.strip()}

    @property
    def using_firestore(self) -> bool:
        return bool(self.FIREBASE_PROJECT_ID and (self.FIREBASE_CREDENTIALS_JSON or self.FIREBASE_CREDENTIALS_PATH))

    @property
    def using_paystack(self) -> bool:
        return bool(self.PAYSTACK_SECRET_KEY and not (self.ENVIRONMENT == "development" and not self.PAYSTACK_SECRET_KEY.startswith("sk_")))

    @property
    def webhook_secret(self) -> str:
        return self.PAYSTACK_WEBHOOK_SECRET or self.PAYSTACK_SECRET_KEY or ""

    def public_config(self) -> dict:
        """Safe-for-browser configuration (no secrets)."""
        return {
            "app_name": self.APP_NAME,
            "environment": self.ENVIRONMENT,
            "firebase_auth_enabled": self.FIREBASE_AUTH_ENABLED and self.using_firestore,
            "firebase_config": (
                {
                    "apiKey": os.getenv("VITE_FIREBASE_API_KEY", ""),
                    "authDomain": os.getenv("VITE_FIREBASE_AUTH_DOMAIN", ""),
                    "projectId": self.FIREBASE_PROJECT_ID,
                    "appId": os.getenv("VITE_FIREBASE_APP_ID", ""),
                    "storageBucket": os.getenv("VITE_FIREBASE_STORAGE_BUCKET", ""),
                }
                if self.FIREBASE_AUTH_ENABLED and self.using_firestore
                else None
            ),
            "payments_live": self.using_paystack,
            "payment_mode": self.PAYMENT_MODE,
            "deposit_percent": self.DEPOSIT_PERCENT,
            "hold_minutes": self.HOLD_MINUTES,
        }


@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()


def firebase_credentials_dict(settings: Settings) -> Optional[dict]:
    if settings.FIREBASE_CREDENTIALS_JSON:
        return json.loads(settings.FIREBASE_CREDENTIALS_JSON)
    if settings.FIREBASE_CREDENTIALS_PATH and os.path.exists(settings.FIREBASE_CREDENTIALS_PATH):
        with open(settings.FIREBASE_CREDENTIALS_PATH, "r", encoding="utf-8") as fh:
            return json.load(fh)
    return None
