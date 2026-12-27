# Placeholder Audit — Every Item That Must Be Replaced With Real Information

This checklist maps **every placeholder, assumption, and drafted value** currently in the Topayinks website to the exact question(s) in the management Google Forms (`docs/GOOGLE-FORM-QUESTIONNAIRE.md` / `docs/google-form-builder.gs`).

**Already accurate (taken from your official Accommodation & Rates Menu):**
- Brand name **Topayinks Luxury Apartments** and motto *A higher quality of Living*
- All **11 apartment names**, their **one/two-bedroom classification** and **floor/location labels**
- Base rates **₦120,000/night** (one-bedroom) and **₦170,000/night** (two-bedroom)
- Currency **NGN** and Nigerian Paystack payment integration

**Everything else below is a placeholder or assumption and must be confirmed/replaced — especially the provisional old menu nightly rates (₦120,000 / ₦170,000), which must be replaced with management's CURRENT prices via `/intake` → Current Room Prices → Admin → Intake Responses → Apply Prices to Website.**

| # | Current placeholder / assumption | Where it appears | Replace using form question(s) |
|---|---|---|---|
| 1 | Monogram SVG logo (not your real logo) | Navbar, footer, favicon, receipts | `logo_upload`, `brand_colors`, `brand_guidelines` |
| 2 | Hero headline “Your Comfort. Your Space. Your Stay.” (requested, confirm approval) | Homepage H1, SEO title | `hero_headline` |
| 3 | Drafted hero subtitle | Homepage hero | `hero_subheadline` |
| 4 | Drafted About Us story and statistics (11 / 24/7 / 3 / 100%) | About page, homepage | `brand_story`, `years_operating`, `total_units`, `number_of_floors`, `security_arrangement`, `housekeeping_details` |
| 5 | Generic address “Topayinks Luxury Apartments, Nigeria” | Footer, Contact, Location, map card | `street_address`, `city`, `state_lga`, `country`, `postal_code` |
| 6 | Assumed city **Lagos, Nigeria** | Location, SEO, structured data | `city`, `state_lga`, `seo_keywords` |
| 7 | Placeholder coordinates 6.485, 3.42 & OpenStreetMap embed | Location map, Contact map, apartment maps | `gps_coordinates`, `google_maps_link`, `map_embed_code`, `address_visibility` |
| 8 | Placeholder phone **+234 800 000 0000** | Footer, Contact, click-to-call | `support_phone`, `emergency_phone` |
| 9 | Placeholder WhatsApp **2348000000000** | WhatsApp buttons everywhere | `whatsapp_number`, `whatsapp_greeting` |
| 10 | Placeholder email **reservations@topayinks.com** | Footer, Contact, policies, email sender | `support_email`, `reservations_email`, `accounts_email`, `email_sender_name` |
| 11 | Generic nearby attractions with made-up distances | Homepage Location section | `nearby_attractions`, `landmarks`, `directions_airport`, `recommended_*` |
| 12 | Assumed check-in **14:00** / check-out **11:00** | Apartment cards, detail pages, booking summary, confirmation | `checkin_time`, `checkout_time`, `early_checkin`, `late_checkout`, `apt_checkin` |
| 13 | Assumed 1 bathroom (1BR) / 2 bathrooms (2BR) | Apartment cards & detail specs | `apt_bathrooms`, `apt_bath_type` |
| 14 | Assumed max guests 2 (1BR) / 4 (2BR) | Cards, filters, booking validation | `apt_max_guests`, `extra_guest_fee`, `extra_bed_fee`, `children_policy` |
| 15 | Assumed amenity list (Wi-Fi, kitchen, AC, Smart TV, security, parking, housekeeping, laundry, workspace, balcony) | Amenity tags, filters, descriptions | `wifi_details`, `kitchen_standard`, `aircon_details`, `tv_details`, `security_arrangement`, `parking_details`, `housekeeping_details`, `laundry_details`, `workspace_details`, `amenities_confirm_lists`, `apt_*` kitchen/furniture questions |
| 16 | Assumed pool, gym & fitness studio | Amenities section, Experience, filters | `pool_exists`, `pool_details`, `gym_exists`, `gym_details`, `other_facilities`, `amenity_photos` |
| 17 | Drafted 6 “Why Choose Us” points | Homepage | `why_choose_us`, `support_hours`, `security_arrangement`, `housekeeping_details`, `nearby_attractions` |
| 18 | Drafted 10 amenity descriptions | Homepage Amenities grid | `wifi_details`, `pool_details`, `kitchen_standard`, `aircon_details`, `tv_details`, `security_arrangement`, `parking_details`, `housekeeping_details`, `laundry_details`, `gym_details`, `other_facilities`, `amenity_rules` |
| 19 | Drafted Experience headline, copy & photography | Homepage Experience section | `experience_copy`, `experience_photos`, `brand_story`, `welcome_amenity` |
| 20 | 3 sample guest testimonials (Adaeze O., Tunde A., Chioma N.) | Homepage Testimonials | `testimonials`, `testimonial_permission`, `google_reviews`, `review_photos` |
| 21 | 1 sample review per apartment (Ngozi E., Ibrahim M., Amara K.) | Apartment detail pages & rating stars | `testimonials`, `review_platforms`, `review_response_policy` |
| 22 | 3 illustrative offers (WEEKEND15, EXTENDED, SEASONAL) | Homepage Special Offers | `weekend_offer`, `extended_stay_offer`, `seasonal_offers`, `offer_terms`, `offer_banners`, `offers_none` |
| 23 | 6 drafted FAQ answers | Contact page FAQ | `faq_answers`, `power_backup`, `water_supply`, `refund_policy`, `checkin_time` |
| 24 | Drafted Booking, Privacy & Terms policies | `/policies/*`, footer links | `booking_policy_text`, `privacy_policy_text`, `terms_text`, `legal_entity`, `registration_number`, `data_retention` |
| 25 | Drafted apartment descriptions & highlights for all 11 | Apartment detail pages & cards | `apt_description`, `apt_highlights`, `apt_decor`, `apt_view`, `apt_living` (11 submissions) |
| 26 | Drafted house rules for all 11 apartments | Apartment detail pages | `house_rules` → `visitor_policy`, `smoking_policy`, `party_policy`, `quiet_hours`, `pet_policy`, `damage_policy`, `apt_rules`, `apt_smoking`, `apt_pets` |
| 27 | 20 generic stock photographs in `frontend/public/images/` | Hero, cards, galleries, amenities, About, Experience | `hero_photo`, `room_photo_sets`, `apt_photos`, `exterior_lobby_photos`, `amenity_photos`, `photo_folder_link`, `photo_usage_rights`, `offer_banners`, `experience_photos`, `brochures` |
| 28 | Assumed weekend rate = base × 1.15 (₦138,000 / ₦195,500) | Nightly price breakdown | `weekend_pricing`, `apt_weekend_price` |
| 29 | Assumed long-stay discounts (10% / 15% / 20% at 7 / 14 / 30 nights) | Live price calculation | `long_stay_discounts` |
| 30 | Assumed 0% service fee, ₦0 cleaning fee, taxes included | Price breakdown & receipts | `cleaning_service_fee`, `taxes`, `utility_charges`, `services_fees` |
| 31 | Assumed full payment at checkout, 50% deposit option, 30-min hold | Checkout & reservation holds | `payment_mode`, `deposit_percent`, `hold_minutes` |
| 32 | Assumed minimum 1 night, no security deposit, no extra-guest fee | Booking engine | `minimum_stay`, `maximum_stay`, `security_deposit`, `extra_guest_fee`, `apt_special_rates` |
| 33 | Drafted cancellation/refund behaviour (admin-managed) | Cancellation requests, refunds | `refund_policy`, `amendments`, `approval_workflow` |
| 34 | Generic social links (instagram.com, facebook.com, x.com) | Footer | `social_links` |
| 35 | Generic SEO title, description, keywords & structured data | `index.html` | `seo_title`, `seo_keywords`, `city`, `street_address` |
| 36 | Generic newsletter copy | Homepage Newsletter | `newsletter_copy`, `offer_approval` |
| 37 | Generic contact intro & footer motto line | Contact page, Footer | `contact_intro`, `footer_note`, `brand_motto` |
| 38 | Placeholder support availability claim “24/7” | Why Choose Us, FAQ, Contact | `support_hours`, `reception_hours`, `emergency_phone`, `response_target` |
| 39 | Placeholder admin account `admin@topayinks.com` / `ChangeMeAdmin#2026` | Admin login (dev) | `admin_users`, `approval_workflow`, `firebase_owner` |
| 40 | Placeholder infrastructure (local store, dev auth, sandbox payments, email outbox) | Backend runtime | `firebase_owner`, `paystack_account_owner`, `email_provider`, `cloudinary_owner`, `domain_name`, `timezone`, `analytics_tracking`, `launch_date`, `test_bookings`, `reporting_needs` |

## How to use this with the Google Forms

1. Open `docs/google-form-builder.gs` → paste into <https://script.google.com> → run **createTopayinksForms**.
2. Share the **Master Form** link and the **Apartment Details Form** link with management, telling them to submit the Apartment form **11 times** (once per apartment).
3. Alternatively send `docs/MANAGEMENT-FILL-IN.md` by WhatsApp/email for offline answers.
4. Once responses arrive, every item in the table above can be updated from the Admin Dashboard (**Admin → Content & Settings**, **Admin → Apartments**) and the remaining backend settings (`docs/SETUP.md`), leaving **zero placeholders** on the live site.
