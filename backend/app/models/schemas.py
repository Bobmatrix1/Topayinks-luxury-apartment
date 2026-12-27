"""Pydantic request/response schemas with strict validation."""
from __future__ import annotations

from datetime import date, datetime
from enum import Enum
from typing import Any, Dict, List, Optional
from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator, model_validator


class StrictModel(BaseModel):
    model_config = ConfigDict(extra="forbid", str_strip_whitespace=True)


class BookingStatus(str, Enum):
    pending = "pending"
    awaiting_payment = "awaiting_payment"
    confirmed = "confirmed"
    checked_in = "checked_in"
    checked_out = "checked_out"
    cancelled = "cancelled"
    refunded = "refunded"
    expired = "expired"


class PaymentStatus(str, Enum):
    pending = "pending"
    awaiting_payment = "awaiting_payment"
    paid = "paid"
    failed = "failed"
    refunded = "refunded"
    expired = "expired"


class UserRole(str, Enum):
    guest = "guest"
    admin = "admin"


class Amenity(str, Enum):
    wifi = "wifi"
    pool = "pool"
    kitchen = "kitchen"
    air_conditioning = "air_conditioning"
    smart_tv = "smart_tv"
    security = "security"
    parking = "parking"
    housekeeping = "housekeeping"
    laundry = "laundry"
    gym = "gym"
    workspace = "workspace"
    balcony = "balcony"


class DatesModel(StrictModel):
    check_in: date
    check_out: date

    @model_validator(mode="after")
    def validate_range(self):
        if self.check_out <= self.check_in:
            raise ValueError("check_out must be after check_in")
        if (self.check_out - self.check_in).days > 365:
            raise ValueError("Maximum stay is 365 nights")
        return self


class AvailabilityRequest(DatesModel):
    apartment_id: Optional[str] = None
    guests: int = Field(default=1, ge=1, le=20)
    rooms: int = Field(default=1, ge=1, le=11)


class PricingLine(BaseModel):
    date: date
    label: str
    amount: float


class PricingResponse(BaseModel):
    apartment_id: str
    check_in: date
    check_out: date
    nights: int
    lines: List[PricingLine]
    subtotal: float
    discount_percent: float
    discount_amount: float
    service_fee: float
    total: float
    amount_due_now: float
    balance_due: float
    payment_mode: str
    currency: str = "NGN"


class GuestDetails(StrictModel):
    full_name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: str = Field(min_length=7, max_length=30, pattern=r"^[+0-9()\-\s]+$")
    special_requests: Optional[str] = Field(default=None, max_length=1000)


class BookingCreate(DatesModel):
    apartment_id: str = Field(min_length=1, max_length=80)
    guests: int = Field(ge=1, le=20)
    rooms: int = Field(ge=1, le=11)
    guest: GuestDetails
    idempotency_key: Optional[str] = Field(default=None, max_length=120)


class PaymentInitializeRequest(StrictModel):
    booking_id: str
    payment_type: str = Field(default="deposit_or_full", pattern="^(deposit_or_full|balance)$")


class OfflinePaymentRequest(StrictModel):
    amount: float = Field(gt=0)
    method: str = Field(min_length=2, max_length=60)
    reference: str = Field(min_length=2, max_length=120)
    note: Optional[str] = Field(default=None, max_length=500)


class RefundRequest(StrictModel):
    amount: Optional[float] = Field(default=None, gt=0)
    reason: str = Field(min_length=3, max_length=500)


class BookingStatusUpdate(StrictModel):
    status: BookingStatus
    note: Optional[str] = Field(default=None, max_length=500)


class CancellationRequest(StrictModel):
    reason: str = Field(min_length=3, max_length=500)


class LoginRequest(StrictModel):
    email: EmailStr
    password: str = Field(min_length=8, max_length=128)


class RegisterRequest(GuestDetails):
    password: str = Field(min_length=8, max_length=128)


class ProfileUpdate(StrictModel):
    full_name: Optional[str] = Field(default=None, min_length=2, max_length=120)
    phone: Optional[str] = Field(default=None, min_length=7, max_length=30, pattern=r"^[+0-9()\-\s]+$")
    notification_prefs: Optional[Dict[str, bool]] = None


class PasswordChange(StrictModel):
    current_password: str = Field(min_length=8, max_length=128)
    new_password: str = Field(min_length=8, max_length=128)


class ApartmentWrite(StrictModel):
    id: Optional[str] = Field(default=None, max_length=80)
    name: str = Field(min_length=2, max_length=100)
    designation: str = Field(min_length=2, max_length=100)
    category: str = Field(pattern="^(one_bedroom|two_bedroom)$")
    floor_label: str = Field(min_length=1, max_length=120)
    bedrooms: int = Field(ge=1, le=10)
    bathrooms: int = Field(ge=1, le=10)
    max_guests: int = Field(ge=1, le=20)
    base_price: float = Field(gt=0)
    weekend_price: Optional[float] = Field(default=None, gt=0)
    seasonal_rates: List[Dict[str, Any]] = Field(default_factory=list)
    amenities: List[str] = Field(default_factory=list)
    description: str = Field(min_length=10, max_length=3000)
    highlights: List[str] = Field(default_factory=list)
    images: List[str] = Field(default_factory=list)
    house_rules: List[str] = Field(default_factory=list)
    check_in_time: str = Field(default="14:00")
    check_out_time: str = Field(default="11:00")
    active: bool = True
    popularity: int = Field(default=50, ge=0, le=1000)
    location: str = Field(default="Topayinks Luxury Apartments")
    map_lat: Optional[float] = None
    map_lng: Optional[float] = None


class InquiryCreate(StrictModel):
    name: str = Field(min_length=2, max_length=120)
    email: EmailStr
    phone: Optional[str] = Field(default=None, max_length=30)
    subject: str = Field(min_length=2, max_length=160)
    message: str = Field(min_length=5, max_length=2000)
    booking_reference: Optional[str] = Field(default=None, max_length=40)


class NewsletterSubscribe(StrictModel):
    email: EmailStr


class ReviewCreate(StrictModel):
    rating: int = Field(ge=1, le=5)
    title: str = Field(min_length=2, max_length=120)
    comment: str = Field(min_length=5, max_length=1000)
    guest_name: str = Field(min_length=2, max_length=120)
