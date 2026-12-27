# Topayinks REST API Reference

Base URL: `/api` · Auth: `Authorization: Bearer <Firebase ID token | dev JWT>`
All mutations validate input with Pydantic; availability and pricing are computed server-side only.

## Public

| Method | Path | Description |
|---|---|---|
| GET | `/health` | Service health |
| GET | `/content` | CMS content, site settings, safe public config |
| GET | `/apartments` | List/filter/sort apartments (`q`, `category`, `location`, `min_price`, `max_price`, `bedrooms`, `min_guests`, `amenities`, `check_in`, `check_out`, `available_only`, `sort`) |
| GET | `/apartments/{id}` | Apartment details, specifications, amenities, house rules, reviews |
| POST | `/apartments/{id}/availability` | Check nights for `{check_in, check_out}` (+ `guests`) |
| POST | `/apartments/{id}/price` | Authoritative quote for dates (nightly lines, weekend, seasonal, long-stay discount, due now, balance) |
| GET | `/apartments/{id}/calendar?month=YYYY-MM` | Per-day availability |
| GET | `/apartments/{id}/reviews` | Approved guest reviews |
| POST | `/contact` | Submit customer inquiry |
| POST | `/newsletter` | Subscribe to updates |

## Authentication & Customer

| Method | Path | Description |
|---|---|---|
| GET | `/auth/config` | Auth mode (dev / Firebase) |
| POST | `/auth/register` | Register (development mode) |
| POST | `/auth/login` | Sign in (development mode) |
| GET | `/auth/me` | Current user |
| PATCH | `/auth/profile` | Update name, phone, notification preferences |
| POST | `/auth/password` | Change password |
| GET | `/auth/notifications` | Customer notifications |
| POST | `/auth/notifications/{id}/read` | Mark read |
| POST | `/apartments/{id}/reviews` | Verified review (requires stay) |
| POST | `/availability` | Search available apartments for dates/guests/rooms |
| POST | `/bookings` | Create reservation + temporary inventory hold (requires auth, `rooms=1`) |
| GET | `/bookings` | Current user's bookings |
| GET | `/bookings/reference/{reference}` | Booking by reference (owner or admin) |
| GET | `/bookings/{id}` | Booking detail (owner or admin) |
| PATCH | `/bookings/{id}/guest` | Update guest details before payment |
| POST | `/bookings/{id}/cancel-request` | Request cancellation |
| GET | `/bookings/{id}/receipt` | HTML booking receipt (owner or admin) |
| GET | `/customers/payments` | Payment history |

## Payments

| Method | Path | Description |
|---|---|---|
| POST | `/payments/initialize` | Initialize Paystack transaction (or sandbox intent); `payment_type: deposit_or_full \| balance` |
| GET | `/payments/verify/{reference}` | Server-side verification + idempotent state transition |
| POST | `/webhooks/paystack` | Signed Paystack webhook (`x-paystack-signature`, HMAC-SHA512) |
| GET | `/payments/{reference}/receipt` | HTML payment receipt |
| POST | `/payments/sandbox/resolve` | Development-only simulated provider callback |

## Admin (role = `admin` required)

| Method | Path | Description |
|---|---|---|
| GET | `/admin/overview` | KPIs, 12-month revenue chart, analytics, recent bookings |
| GET | `/admin/bookings` | Search/filter/export CSV (`export=true`) |
| GET | `/admin/bookings/{id}` | Booking + payments + audit trail |
| POST | `/admin/bookings/{id}/status` | Status transition (enforces paid balance) |
| POST | `/admin/bookings/{id}/offline-payment` | Record offline payment with audit entry |
| POST | `/admin/bookings/{id}/refund` | Issue refund via Paystack + release inventory |
| POST | `/admin/bookings/{id}/cancel` | Cancel unpaid booking |
| GET/PATCH | `/admin/customers`, `/admin/customers/{email}/status` | Customer management & suspension |
| GET/PATCH | `/admin/inquiries`, `/admin/inquiries/{id}` | Support inquiry management |
| GET/POST | `/admin/notifications`, `/admin/notifications/read-all` | Admin notification centre |
| GET | `/admin/email-outbox` | Transactional email archive |
| GET | `/admin/audit-logs` | Sensitive operations audit trail |
| GET/POST/PUT/DELETE | `/admin/apartments` | Apartment CRUD & deactivation |
| POST | `/admin/upload` | Multipart image upload (Cloudinary / local dev) |
| PATCH | `/admin/content` | CMS sections (hero, copy, offers, testimonials, policies) |
| PATCH | `/admin/settings` | Payment mode, hold minutes, contact details, map |

## Booking Lifecycle

```
awaiting_payment ──(verified payment)──▶ confirmed ──▶ checked_in ──▶ checked_out
        │                                    │
        ├──(hold expired / payment failed)──▶ expired / cancelled
        └──(admin refund)────────────────────▶ refunded
```
