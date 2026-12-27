"""Apartment catalogue, availability, pricing quotes, and reviews."""
from __future__ import annotations

from datetime import date, datetime, timezone
from typing import Any, Dict, List, Optional

from fastapi import APIRouter, Depends, HTTPException, Query

from app.auth.dependencies import get_optional_user
from app.db.store import Store
from app.deps import get_store, settings_dep
from app.models.schemas import DatesModel, ReviewCreate
from app.auth.security import generate_reference, utcnow_iso
from app.services.availability import get_availability, sweep_expired_holds
from app.services.pricing import calculate_quote

router = APIRouter(prefix="/api/apartments", tags=["Apartments"])


def _reviews_for(store: Store, apartment_id: str) -> List[dict]:
    return [r for r in (store.get("reviews", apartment_id) or {}).get("items", []) if r.get("approved", True)]


def _enrich(store: Store, apt: dict, include_reviews: bool = False) -> dict:
    out = {**apt}
    revs = _reviews_for(store, apt["id"])
    out["review_count"] = len(revs)
    out["rating_avg"] = round(sum(float(r["rating"]) for r in revs) / len(revs), 1) if revs else 4.9
    if include_reviews:
        out["reviews"] = revs
    return out


@router.get("")
async def list_apartments(
    q: Optional[str] = Query(default=None, max_length=100),
    location: Optional[str] = Query(default=None, max_length=100),
    category: Optional[str] = Query(default=None),
    min_price: Optional[float] = Query(default=None, ge=0),
    max_price: Optional[float] = Query(default=None, ge=0),
    bedrooms: Optional[int] = Query(default=None, ge=1, le=10),
    min_guests: Optional[int] = Query(default=None, ge=1, le=20),
    amenities: Optional[str] = Query(default=None, max_length=300),
    check_in: Optional[date] = None,
    check_out: Optional[date] = None,
    available_only: bool = False,
    sort: str = Query(default="popularity", pattern="^(popularity|price_asc|price_desc|name_asc|rating)$"),
    store: Store = Depends(get_store),
):
    await sweep_expired_holds(store)
    items = [a for a in store.all("apartments") if a.get("active", True)]
    if q:
        needle = q.lower()
        items = [a for a in items if needle in f"{a['name']} {a.get('designation','')} {a.get('location','')} {a.get('description','')}".lower()]
    if location:
        needle = location.lower()
        items = [a for a in items if needle in f"{a.get('location','')} {a.get('floor_label','')}".lower()]
    if category:
        items = [a for a in items if a.get("category") == category]
    if min_price is not None:
        items = [a for a in items if float(a["base_price"]) >= min_price]
    if max_price is not None:
        items = [a for a in items if float(a["base_price"]) <= max_price]
    if bedrooms is not None:
        items = [a for a in items if int(a["bedrooms"]) == bedrooms]
    if min_guests is not None:
        items = [a for a in items if int(a["max_guests"]) >= min_guests]
    if amenities:
        wanted = {a.strip() for a in amenities.split(",") if a.strip()}
        items = [a for a in items if wanted.issubset(set(a.get("amenities") or []))]
    if check_in and check_out and check_out > check_in:
        if available_only:
            for a in items:
                av = await get_availability(store, a["id"], check_in, check_out, min_guests or 1)
                a["_available"] = av["available"]
            items = [a for a in items if a.get("_available")]
        else:
            for a in items:
                av = await get_availability(store, a["id"], check_in, check_out, min_guests or 1)
                a["available_for_dates"] = av["available"]
                a["unavailable_nights"] = av["unavailable_nights"]

    enriched = [_enrich(store, a) for a in items]
    key_map = {
        "popularity": lambda a: -int(a.get("popularity", 0)),
        "price_asc": lambda a: float(a["base_price"]),
        "price_desc": lambda a: -float(a["base_price"]),
        "name_asc": lambda a: a["name"].lower(),
        "rating": lambda a: -float(a.get("rating_avg", 0)),
    }
    enriched.sort(key=key_map[sort])
    return {"items": enriched, "total": len(enriched)}


@router.get("/{apartment_id}")
async def get_apartment(apartment_id: str, store: Store = Depends(get_store)):
    apt = store.get("apartments", apartment_id)
    if not apt or not apt.get("active", True):
        raise HTTPException(status_code=404, detail="Apartment not found")
    return _enrich(store, apt, include_reviews=True)


@router.post("/{apartment_id}/availability")
async def apartment_availability(apartment_id: str, payload: DatesModel,
                                  guests: int = Query(default=1, ge=1, le=20),
                                  store: Store = Depends(get_store)):
    return await get_availability(store, apartment_id, payload.check_in, payload.check_out, guests)


@router.post("/{apartment_id}/price")
async def apartment_price(apartment_id: str, payload: DatesModel, store: Store = Depends(get_store)):
    apt = store.get("apartments", apartment_id)
    if not apt or not apt.get("active", True):
        raise HTTPException(status_code=404, detail="Apartment not found")
    return calculate_quote(store, apt, payload.check_in, payload.check_out)


@router.get("/{apartment_id}/calendar")
async def apartment_calendar(apartment_id: str, month: str = Query(default=None, pattern=r"^\d{4}-\d{2}$"),
                             store: Store = Depends(get_store)):
    """Per-day availability for a calendar month (server-authoritative)."""
    import calendar as cal
    from datetime import timedelta
    if not store.get("apartments", apartment_id):
        raise HTTPException(status_code=404, detail="Apartment not found")
    await sweep_expired_holds(store)
    year, mon = map(int, (month or date.today().strftime("%Y-%m")).split("-"))
    days = cal.monthrange(year, mon)[1]
    now = datetime.now(timezone.utc)
    out = []
    for day in range(1, days + 1):
        night = date(year, mon, day)
        hold = store.get("night_holds", f"{apartment_id}:{night.isoformat()}")
        blocked = bool(hold and not (hold.get("state") == "held" and hold.get("expires_at")
                                     and datetime.fromisoformat(hold["expires_at"].replace("Z", "+00:00")).astimezone(timezone.utc) <= now))
        out.append({"date": night.isoformat(), "available": not blocked})
    return {"month": f"{year:04d}-{mon:02d}", "days": out}


@router.get("/{apartment_id}/reviews")
async def apartment_reviews(apartment_id: str, store: Store = Depends(get_store)):
    if not store.get("apartments", apartment_id):
        raise HTTPException(status_code=404, detail="Apartment not found")
    return {"items": _reviews_for(store, apartment_id)}


@router.post("/{apartment_id}/reviews", status_code=201)
async def add_review(apartment_id: str, payload: ReviewCreate, store: Store = Depends(get_store),
                     user: Optional[Dict[str, Any]] = Depends(get_optional_user)):
    if not store.get("apartments", apartment_id):
        raise HTTPException(status_code=404, detail="Apartment not found")
    # Only guests with a completed stay at this apartment may publish a verified review
    if user:
        eligible = any(
            b.get("user_id") == user["id"] and b.get("apartment_id") == apartment_id
            and b.get("status") in ("checked_out", "confirmed")
            for b in store.query("bookings", user_id=user["id"])
        )
        if not eligible:
            raise HTTPException(status_code=403, detail="Reviews are available to guests with a booking at this residence")
    else:
        raise HTTPException(status_code=401, detail="Please sign in to leave a review")
    doc = store.get("reviews", apartment_id) or {"id": apartment_id, "apartment_id": apartment_id, "items": []}
    item = {**payload.model_dump(), "id": generate_reference("REV"), "date": date.today().isoformat(),
            "apartment_id": apartment_id, "approved": True}
    doc["items"].append(item)
    store.set("reviews", apartment_id, doc)
    return item
