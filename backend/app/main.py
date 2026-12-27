"""Topayinks Luxury Apartments — FastAPI application entry point."""
from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.exceptions import RequestValidationError
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from app.auth.dependencies import get_current_user  # noqa: F401 (ensures auth wiring loaded)
from app.config import get_settings
from app.db.seed import seed_database
from app.deps import get_store
from app.middleware.security import RateLimitMiddleware, SecurityHeadersMiddleware
from app.routers import admin, admin_content, apartments, auth, bookings, intake, payments, public
from app.services.availability import sweep_expired_holds
from app.services.notifications import upcoming_checkin_digest

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(name)s: %(message)s")
log = logging.getLogger("topayinks")

settings = get_settings()


async def _maintenance_loop() -> None:
    while True:
        try:
            store = get_store()
            await sweep_expired_holds(store)
            await upcoming_checkin_digest(store, settings)
        except Exception:
            log.exception("Background maintenance cycle failed")
        await asyncio.sleep(60)


@asynccontextmanager
async def lifespan(app: FastAPI):
    store = get_store()
    seed_database(store, settings)
    log.info("Topayinks API ready | environment=%s | firestore=%s | paystack=%s",
             settings.ENVIRONMENT, settings.using_firestore, settings.using_paystack)
    if settings.ENVIRONMENT == "production" and (settings.DEV_AUTH_ENABLED or settings.DEV_PAYMENTS_ENABLED):
        log.error("PRODUCTION SAFETY WARNING: dev auth or dev payments must be disabled")
    task = asyncio.create_task(_maintenance_loop())
    yield
    task.cancel()
    try:
        await task
    except asyncio.CancelledError:
        pass


app = FastAPI(
    title="Topayinks Luxury Apartments API",
    description="Luxury serviced apartment reservations, secure Paystack payments, and property management.",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(SecurityHeadersMiddleware)
app.add_middleware(RateLimitMiddleware, max_requests=settings.RATE_LIMIT_PER_MINUTE)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins_list,
    allow_credentials=True,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allow_headers=["Authorization", "Content-Type", "X-Paystack-Signature"],
)


@app.exception_handler(HTTPException)
async def http_exception_handler(request: Request, exc: HTTPException):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.detail})


@app.exception_handler(RequestValidationError)
async def validation_exception_handler(request: Request, exc: RequestValidationError):
    errors = [{"field": ".".join(str(x) for x in e["loc"][1:]), "message": e["msg"]} for e in exc.errors()]
    return JSONResponse(status_code=422, content={"detail": "Please check the highlighted fields", "errors": errors})


@app.exception_handler(Exception)
async def unhandled_exception_handler(request: Request, exc: Exception):
    log.exception("Unhandled error on %s %s", request.method, request.url.path)
    return JSONResponse(status_code=500, content={"detail": "An unexpected error occurred. Please try again."})


for module in (public, auth, apartments, bookings, payments, admin, admin_content, intake):
    app.include_router(module.router)

# Local development static assets (production serves images from Vercel/CDN + Cloudinary)
images_dir = Path(__file__).resolve().parents[2] / "frontend" / "public" / "images"
if images_dir.exists():
    app.mount("/images", StaticFiles(directory=str(images_dir)), name="images")
uploads_dir = Path(__file__).resolve().parents[2] / "uploads"
uploads_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(uploads_dir)), name="uploads")


@app.get("/health", tags=["Health"])
async def health():
    return {"status": "ok", "service": "Topayinks API", "version": "1.0.0"}
