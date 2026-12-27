"""Seed data derived from the official Topayinks Accommodation & Rates Menu.

Rates:
  One-Bedroom Apartments  - ₦120,000 / night  (Rome, Lisbon, California, Casablanca,
                                                Barcelona, New Jersey, Istanbul)
  Two-Bedroom Apartments  - ₦170,000 / night  (Paris, New York, Dubai, Tokyo)
"""
from __future__ import annotations

from typing import Any, Dict, List

from app.auth.security import hash_password, utcnow_iso
from app.config import Settings
from app.db.store import Store

IMG = "/images/"

ONE_BEDROOM = [
    ("rome", "Rome", "Ground Floor (Back of Reception)"),
    ("lisbon", "Lisbon", "Ground Floor (Front)"),
    ("california", "California", "Ground Floor (Back)"),
    ("casablanca", "Casablanca", "First Floor (Front)"),
    ("barcelona", "Barcelona", "First Floor (Back)"),
    ("new-jersey", "New Jersey", "Second Floor (Front)"),
    ("istanbul", "Istanbul", "Second Floor (Back)"),
]

TWO_BEDROOM = [
    ("paris", "Paris", "Ground Floor"),
    ("new-york", "New York", "First Floor (Right)"),
    ("dubai", "Dubai", "First Floor (Left)"),
    ("tokyo", "Tokyo", "Second Floor"),
]

ONE_IMAGES = ["room-one-a.jpg", "room-one-b.jpg", "room-one-c.jpg", "bathroom.jpg", "living-a.jpg"]
TWO_IMAGES = ["room-two-a.jpg", "room-two-b.jpg", "room-two-c.jpg", "bathroom.jpg", "living-b.jpg"]

BASE_AMENITIES = [
    "wifi", "kitchen", "air_conditioning", "smart_tv", "security",
    "parking", "housekeeping", "laundry",
]

DEFAULT_CONTENT: Dict[str, Dict[str, Any]] = {
    "site_settings": {
        "id": "site_settings",
        "brand_name": "Topayinks",
        "brand_tagline": "Luxury Apartments",
        "brand_motto": "A higher quality of living",
        "currency": "NGN",
        "address": "Topayinks Luxury Apartments, Nigeria",
        "city": "Lagos, Nigeria",
        "support_phone": "+234 800 000 0000",
        "whatsapp_phone": "2348000000000",
        "support_email": "reservations@topayinks.com",
        "check_in_time": "14:00",
        "check_out_time": "11:00",
        "map_embed_url": "https://www.openstreetmap.org/export/embed.html?bbox=3.35%2C6.42%2C3.50%2C6.55&layer=mapnik&marker=6.485%2C3.42",
        "map_lat": 6.485,
        "map_lng": 3.42,
        "payment_mode": "full",
        "deposit_percent": 50,
        "balance_due_hours_before_checkin": 48,
        "hold_minutes": 30,
        "long_stay_discounts": {"7": 10, "14": 15, "30": 20},
        "service_fee_percent": 0,
        "weekend_days": [4, 5],  # Friday, Saturday
        "weekend_multiplier": 1.15,
        "nearby_attractions": [
            {"name": "Fine dining & restaurants", "distance": "Within 10 minutes"},
            {"name": "Premier shopping centres", "distance": "Within 15 minutes"},
            {"name": "Business districts", "distance": "Within 20 minutes"},
            {"name": "International airport", "distance": "Within 45 minutes"},
        ],
    },
    "content": {
        "id": "content",
        "hero": {
            "eyebrow": "Topayinks Luxury Apartments",
            "title": "Your Comfort. Your Space. Your Stay.",
            "subtitle": "Thoughtfully appointed serviced apartments where quiet elegance meets the freedom of home. Designed for extended stays, discerning travellers, and effortless living.",
            "image": IMG + "hero.jpg",
            "cta_label": "Book Your Stay",
        },
        "about": {
            "eyebrow": "About Topayinks",
            "title": "A higher quality of living, in every detail.",
            "body": "Topayinks Luxury Apartments redefines serviced living with eleven individually designed residences, each named after an iconic city. From warm ivory interiors and rich burgundy accents to attentive 24/7 service, every space is curated for comfort, privacy, and calm — whether you are staying for a night or a season.",
            "image": IMG + "exterior.jpg",
            "stats": [
                {"value": "11", "label": "Signature residences"},
                {"value": "24/7", "label": "Concierge & security"},
                {"value": "3", "label": "Floors of calm"},
                {"value": "100%", "label": "Fully furnished"},
            ],
        },
        "experience": {
            "eyebrow": "The Topayinks Experience",
            "title": "Live beautifully, wherever you are.",
            "body": "Begin the morning in a sunlit living room, prepare a quiet dinner in your fully equipped kitchen, and unwind with resort-inspired amenities. Every detail is considered so your stay feels less like a hotel and more like your own private address.",
            "image": IMG + "experience-lounge.jpg",
            "secondary_image": IMG + "experience-detail.jpg",
        },
        "why_choose_us": [
            {"icon": "sparkles", "title": "Premium Comfort", "text": "Curated furnishings, premium linens, and serene interiors designed for restorative rest."},
            {"icon": "headphones", "title": "24/7 Customer Support", "text": "A dedicated team available around the clock for arrivals, requests, and local guidance."},
            {"icon": "shield", "title": "Secure Reservations", "text": "Verified payments, transparent pricing, and protected booking references."},
            {"icon": "sofa", "title": "Fully Furnished", "text": "Move-in ready homes with kitchens, smart TVs, workspace, and everything in between."},
            {"icon": "calendar", "title": "Flexible Accommodation", "text": "Nightly, weekend, and extended-stay options tailored to your plans."},
            {"icon": "map-pin", "title": "Excellent Locations", "text": "Thoughtfully positioned near dining, shopping, and business destinations."},
        ],
        "amenities": [
            {"icon": "wifi", "name": "Free High-Speed Wi-Fi", "description": "Reliable fibre connectivity throughout every residence."},
            {"icon": "waves", "name": "Swimming Pool", "description": "Refreshing pool access for moments of leisure."},
            {"icon": "chef-hat", "name": "Fully Equipped Kitchen", "description": "Cook at your own pace with modern appliances and cookware."},
            {"icon": "wind", "name": "Air Conditioning", "description": "Climate-controlled comfort in every room."},
            {"icon": "tv", "name": "Smart TV", "description": "Stream your favourites on a large-format smart screen."},
            {"icon": "shield-check", "name": "24/7 Security", "description": "Controlled access and round-the-clock on-site presence."},
            {"icon": "car", "name": "Parking", "description": "Convenient, secure parking for residents and guests."},
            {"icon": "sparkles", "name": "Housekeeping", "description": "Immaculate preparation and optional periodic servicing."},
            {"icon": "shirt", "name": "Laundry Facilities", "description": "In-unit and shared laundry conveniences."},
            {"icon": "dumbbell", "name": "Fitness Studio", "description": "Well-equipped gym access where available."},
        ],
        "testimonials": [
            {"name": "Adaeze O.", "rating": 5, "date": "2026-11-18", "apartment": "Paris", "comment": "The apartment felt like a private retreat. Spotless, beautifully furnished, and the check-in was effortless. I will absolutely return for longer stays."},
            {"name": "Tunde A.", "rating": 5, "date": "2026-10-04", "apartment": "Casablanca", "comment": "Quiet, secure, and genuinely premium. Having a proper kitchen and reliable Wi-Fi made a three-week work trip feel like home."},
            {"name": "Chioma N.", "rating": 5, "date": "2026-09-22", "apartment": "Dubai", "comment": "Every detail was considered — from the linens to the attentive support team. The online booking and payment process was seamless."},
        ],
        "offers": [
            {"id": "weekend", "tag": "Weekend Escape", "title": "Unwind in Style", "description": "Enjoy a relaxed two-night weekend stay with late checkout on request.", "code": "WEEKEND15", "discount_percent": 15, "active": True, "image": IMG + "room-two-d.jpg"},
            {"id": "extended", "tag": "Extended Stay", "title": "Stay Longer, Save More", "description": "Automatic savings of up to 20% on stays of 7, 14, or 30 nights and above.", "code": "EXTENDED", "discount_percent": 20, "active": True, "image": IMG + "room-one-a.jpg"},
            {"id": "seasonal", "tag": "Seasonal Promotion", "title": "Festive Residence Rate", "description": "Celebrate the season with complimentary housekeeping on arrival.", "code": "SEASONAL", "discount_percent": 10, "active": True, "image": IMG + "experience-lounge.jpg"},
        ],
        "faqs": [
            {"q": "What time is check-in and check-out?", "a": "Check-in is from 2:00 PM and check-out is by 11:00 AM. Early check-in or late check-out may be requested and is subject to availability."},
            {"q": "How do I confirm my reservation?", "a": "Select your apartment and dates, complete payment through our secure Paystack checkout, and your booking is confirmed immediately with a unique reference and email receipt."},
            {"q": "Can I book a long stay?", "a": "Yes. Stays of 7 nights or more receive automatic long-stay discounts, applied transparently in the price breakdown before payment."},
            {"q": "What payment methods are accepted?", "a": "We accept debit cards, bank transfers, and other methods supported by Paystack for Nigerian customers."},
            {"q": "What is your cancellation policy?", "a": "Cancellation requests can be submitted from your dashboard. Refunds are assessed according to the policy in effect at booking and processed back through the original payment method."},
            {"q": "Are the apartments suitable for families and remote work?", "a": "Absolutely. Our two-bedroom residences sleep up to four guests, and every apartment includes high-speed Wi-Fi, a dedicated workspace area, and a fully equipped kitchen."},
        ],
        "policies": {
            "booking": "Reservations are secured by payment of the amount shown at checkout. A temporary inventory hold protects your selected dates while you complete payment. Unpaid reservations are released automatically when the hold expires. Guests must be at least 18 years old and provide valid identification at check-in. Check-in is 2:00 PM and check-out is 11:00 AM. Quiet hours are observed from 10:00 PM to 7:00 AM. No smoking indoors; no parties or events. Pets are subject to prior written approval. Long-stay discounts are applied automatically to stays of 7 nights or more.",
            "privacy": "Topayinks collects only the information necessary to provide reservations, payments, and guest support: name, email, phone number, booking details, and payment references. Payment card details are handled exclusively by Paystack and are never stored on our servers. We do not sell personal data. Data is used to deliver booking services, send transactional notices, and improve guest experience, and is retained only as long as required for legal and operational purposes. You may request access, correction, or deletion of your data by contacting reservations@topayinks.com.",
            "terms": "By booking with Topayinks you agree to these terms, the booking policies, and the house rules of your selected residence. Rates are quoted in Nigerian Naira (NGN) per night and may vary by date, weekend, and season. All prices and availability are confirmed server-side at the time of reservation. Topayinks is not liable for circumstances beyond reasonable control, and any dispute will be governed by the laws of the Federal Republic of Nigeria. Administered cancellations and refunds are recorded in your booking history.",
        },
    },
    "reviews": {
        "paris": [
            {"id": "r1", "name": "Adaeze O.", "rating": 5, "title": "Effortless luxury", "comment": "Spacious, immaculate, and wonderfully quiet.", "date": "2026-11-18", "apartment_id": "paris", "approved": True},
        ],
        "dubai": [
            {"id": "r2", "name": "Chioma N.", "rating": 5, "title": "Home away from home", "comment": "Beautiful interiors and a kitchen that actually works for real cooking.", "date": "2026-09-22", "apartment_id": "dubai", "approved": True},
        ],
        "casablanca": [
            {"id": "r3", "name": "Tunde A.", "rating": 5, "title": "Ideal for work", "comment": "Fast Wi-Fi, comfortable desk space, and wonderfully attentive staff.", "date": "2026-10-04", "apartment_id": "casablanca", "approved": True},
        ],
    },
}


def build_apartments() -> List[Dict[str, Any]]:
    apartments: List[Dict[str, Any]] = []
    for i, (slug, name, label) in enumerate(ONE_BEDROOM):
        imgs = [IMG + f for f in ONE_IMAGES]
        apartments.append({
            "id": slug,
            "name": name,
            "designation": name,
            "category": "one_bedroom",
            "floor_label": label,
            "location": f"{label} · Topayinks Luxury Apartments",
            "bedrooms": 1,
            "bathrooms": 1,
            "max_guests": 2,
            "base_price": 120000,
            "weekend_price": 138000,
            "seasonal_rates": [],
            "amenities": BASE_AMENITIES + ["workspace"],
            "description": f"Welcome to {name}, an intimate one-bedroom residence positioned on the {label.lower()}. Designed around warm ivory tones, refined textures, and thoughtful touches, it offers a serene private retreat with a fully equipped kitchenette, generous living space, and hotel-grade comfort for one or two guests.",
            "highlights": [label, "King-size bed", "Fully equipped kitchenette", "Smart TV & high-speed Wi-Fi", "24/7 concierge"],
            "images": imgs[i % 2:] + imgs[: i % 2],
            "house_rules": ["Check-in from 14:00, check-out by 11:00", "No smoking indoors", "No parties or events", "Quiet hours 22:00–07:00", "Valid ID required at check-in"],
            "check_in_time": "14:00",
            "check_out_time": "11:00",
            "active": True,
            "popularity": 60 + (7 - i) * 3,
            "map_lat": None,
            "map_lng": None,
            "created_at": utcnow_iso(),
        })
    for i, (slug, name, label) in enumerate(TWO_BEDROOM):
        imgs = [IMG + f for f in TWO_IMAGES]
        apartments.append({
            "id": slug,
            "name": name,
            "designation": name,
            "category": "two_bedroom",
            "floor_label": label,
            "location": f"{label} · Topayinks Luxury Apartments",
            "bedrooms": 2,
            "bathrooms": 2,
            "max_guests": 4,
            "base_price": 170000,
            "weekend_price": 195500,
            "seasonal_rates": [],
            "amenities": BASE_AMENITIES + ["workspace", "balcony"],
            "description": f"{name} is a generous two-bedroom residence located on the {label.lower()}. With two serene bedrooms, an expansive living and dining area, and a full kitchen, it is crafted for families, colleagues, and extended stays that call for both space and sophistication.",
            "highlights": [label, "Two king bedrooms", "Full kitchen & dining area", "Dedicated workspace", "24/7 concierge"],
            "images": imgs[i % 2:] + imgs[: i % 2],
            "house_rules": ["Check-in from 14:00, check-out by 11:00", "No smoking indoors", "No parties or events", "Quiet hours 22:00–07:00", "Valid ID required at check-in"],
            "check_in_time": "14:00",
            "check_out_time": "11:00",
            "active": True,
            "popularity": 80 + (4 - i) * 4,
            "map_lat": None,
            "map_lng": None,
            "created_at": utcnow_iso(),
        })
    return apartments


def seed_database(store: Store, settings: Settings) -> None:
    """Idempotently populate initial apartments, CMS content, and dev admin account."""
    existing = store.all("apartments")
    if not existing:
        for apt in build_apartments():
            store.set("apartments", apt["id"], apt)
    for collection, doc in DEFAULT_CONTENT.items():
        doc_id = doc.get("id") or collection
        doc = {**doc, "id": doc_id} if "id" not in doc else doc
        if store.get(collection, doc_id) is None:
            store.set(collection, doc_id, doc)

    # Ensure every residence has sample guest reviews (replaceable by the owner)
    sample_reviews = [
        ("Ngozi E.", 5, "Immaculate and serene", "Beautifully furnished, quiet, and check-in took minutes. It felt like home immediately."),
        ("Ibrahim M.", 5, "Excellent for extended stays", "The kitchen, reliable Wi-Fi, and attentive 24/7 support made my work trip effortless."),
        ("Amara K.", 4, "Thoughtful details", "Lovely interiors and secure parking. I would happily stay here again."),
    ]
    for idx, apt in enumerate(build_apartments()):
        if store.get("reviews", apt["id"]) is None:
            name, rating, title, comment = sample_reviews[idx % len(sample_reviews)]
            store.set("reviews", apt["id"], {
                "id": apt["id"], "apartment_id": apt["id"],
                "items": [{"id": f"REV-{apt['id'].upper()}-1", "name": name, "rating": rating,
                           "title": title, "comment": comment, "date": "2026-11-12",
                           "apartment_id": apt["id"], "approved": True}],
            })

    if not settings.using_firestore and settings.DEV_AUTH_ENABLED:
        email = settings.SEED_ADMIN_EMAIL.lower()
        if not store.get("users", email):
            store.set("users", email, {
                "uid": "admin-seed",
                "id": email,
                "email": email,
                "full_name": "Topayinks Administrator",
                "phone": settings.SEED_ADMIN_EMAIL and "+2348000000000",
                "role": "admin",
                "status": "active",
                "password_hash": hash_password(settings.SEED_ADMIN_PASSWORD),
                "notification_prefs": {"email": True, "sms": False, "offers": True},
                "created_at": utcnow_iso(),
            })
