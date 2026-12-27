# Fillable Management Forms (in project root)

Four ready-to-fill documents sit directly in `C:\projects\topayinks\`:

| File | Format | How to fill |
|---|---|---|
| `Topayinks-Master-Information-Form.docx` | Microsoft Word / Google Docs | **192 fillable content controls** (text boxes + dropdowns). Click a shaded box and type; select dropdowns; save and send back. |
| `Topayinks-Master-Information-Form.pdf` | Fillable PDF (Acrobat, Edge, Chrome) | **192 AcroForm fields**, 13 pages. Same questions as the Word version. |
| `Topayinks-Apartment-Details-Form.docx` | Microsoft Word / Google Docs | **65 fillable content controls**. Fill **one copy per apartment (11 copies)**. |
| `Topayinks-Apartment-Details-Form.pdf` | Fillable PDF | **65 AcroForm fields**, 5 pages. Fill **11 times** (once per apartment). |

**Master form:** 166 questions across 13 sections (brand, location/map, building/security/utilities, shared amenities, pricing/payments/refunds, check-in/out & house rules, guest services, approved website copy & policies, real testimonials, offers, contact/WhatsApp/notifications, photos, technical/admin/launch).

**Apartment Details form:** 53 questions across 6 sections (identity & rate, bedrooms/beds/bathrooms, kitchen & appliances, furniture/electronics/comfort, apartment-specific rules & housekeeping, photos & final confirmation) with a dropdown for the 11 apartment designations.

## Recommended workflow
1. Send management **`Topayinks-Master-Information-Form.docx`** (or `.pdf`) + **`Topayinks-Apartment-Details-Form.docx`** (or `.pdf`).
2. Ask them to submit the Apartment Details form **11 times** — once for Rome, Lisbon, California, Casablanca, Barcelona, New Jersey, Istanbul, Paris, New York, Dubai, Tokyo — and attach real photos/logos/brochures to their reply.
3. Cross-check returned answers against `docs/PLACEHOLDER-AUDIT.md` (all 40 placeholder groups mapped to questions).
4. Apply answers in **Admin → Content & Settings** and **Admin → Apartments** on the website.

## Regenerating the forms
All four files are generated from `docs/form-questions.json`:
```powershell
python scripts/build-fillable-forms.py
node scripts/generate-form-docs.mjs   # also refreshes Google Forms Apps Script + Markdown copies
```
