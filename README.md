# Topayinks Luxury Apartments

<p align="center">
  <strong>Your Comfort. Your Space. Your Stay.</strong>
</p>

<p align="center">
  A premium full-stack booking platform for Topayinks Luxury Apartments — a luxury serviced apartment experience in Benin City, Nigeria.
</p>

<p align="center">
  <img alt="React" src="https://img.shields.io/badge/Frontend-React%20%2B%20Vite-1f2937?style=for-the-badge&logo=react&logoColor=61DAFB" />
  <img alt="FastAPI" src="https://img.shields.io/badge/Backend-FastAPI-0f766e?style=for-the-badge&logo=fastapi&logoColor=white" />
  <img alt="Tailwind" src="https://img.shields.io/badge/UI-Tailwind%20CSS-0f172a?style=for-the-badge&logo=tailwindcss&logoColor=38BDF8" />
  <img alt="Paystack" src="https://img.shields.io/badge/Payments-Paystack-0f766e?style=for-the-badge" />
</p>

---

## Overview

**Topayinks Luxury Apartments** is a modern hospitality web platform built to showcase luxury residences, handle availability-based bookings, accept secure payments, and give admins a clean operations dashboard.

The project includes:

- a premium guest-facing website
- a booking and availability flow
- Paystack-ready payment integration
- an admin console for operations
- a standalone management intake form for collecting real property details
- Telegram delivery for management form submissions

---

## Highlights

### Guest Experience
- Elegant luxury landing page with premium brand styling
- Apartment browsing by residence details, images, and room type
- Booking flow with date selection and availability search
- Apartment detail pages with pricing, gallery, and reservation flow
- Responsive mobile-first experience
- Light mode / dark mode support
- Glass-style UI components and smooth interactions

### Booking & Payments
- Date-based availability search
- Booking creation and checkout flow
- Paystack payment initialization and verification flow
- Booking reference and receipt-friendly flow
- Secure backend validation

### Admin & Operations
- Admin dashboard and protected routes
- Booking management
- Apartment/content management
- Manual booking support
- Intake form submission review
- Apply submitted room prices from management intake

### Management Intake
- Standalone form site for collecting real apartment details from management
- Single-page form covering all residences
- Image upload support
- Telegram delivery for submitted details and attachments
- Can be deployed separately on Vercel

---

## Tech Stack

| Layer | Technology |
|---|---|
| Frontend | React, TypeScript, Vite, Tailwind CSS, Framer Motion |
| Backend | FastAPI, Pydantic, Python |
| Auth | JWT-based authentication |
| Payments | Paystack |
| Data | Local JSON store (dev) / Firebase-ready service layer |
| Media | Cloudinary-ready upload flow |
| Notifications | Telegram Bot API, email-ready service layer |
| Deployment | Vercel (frontend/form-site), Render-friendly backend |

---

## Project Structure

```text
Topayinks-luxury-apartment/
├── frontend/                 # Main guest-facing website (React + Vite)
│   ├── src/
│   │   ├── components/       # UI components (Navbar, Cards, Glass UI, DatePicker, etc.)
│   │   ├── pages/            # Home, Apartments, Booking, Auth, Admin, etc.
│   │   ├── context/          # App state / auth / toast
│   │   ├── lib/              # API + utilities
│   │   └── styles/           # Global styles
│   └── public/               # Images and static assets
├── backend/                  # FastAPI backend
│   ├── app/
│   │   ├── routers/          # Auth, apartments, bookings, payments, admin, intake
│   │   ├── services/         # Store, Telegram, email, Paystack, etc.
│   │   └── schemas.py        # Pydantic models
│   └── tests/                # Backend tests
├── form-site/                # Standalone Vercel-ready management intake form
│   ├── src/                  # Standalone form UI
│   └── api/                  # Vercel serverless Telegram submission endpoint
├── docs/                     # Setup notes and form docs
└── README.md
```

---

## Local Development

### 1. Clone the repository

```bash
git clone https://github.com/Bobmatrix1/Topayinks-luxury-apartment.git
cd Topayinks-luxury-apartment
```

### 2. Run the backend

```bash
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
# macOS/Linux
# source .venv/bin/activate

pip install -r requirements.txt
uvicorn app.main:app --reload --host 127.0.0.1 --port 8000
```

Backend runs at: `http://127.0.0.1:8000`

### 3. Run the frontend

Open a new terminal:

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at: `http://127.0.0.1:5174` (or the port shown by Vite)

---

## Environment Variables

### Backend (`backend/.env`)

Create a `.env` file in `backend/` (see `backend/.env.example`):

```env
APP_ENV=development
FRONTEND_URL=http://127.0.0.1:5174
JWT_SECRET=change-this
ADMIN_EMAIL=admin@topayinks.com
ADMIN_PASSWORD=ChangeMeAdmin#2026

# Paystack
PAYSTACK_SECRET_KEY=
PAYSTACK_PUBLIC_KEY=
PAYSTACK_WEBHOOK_SECRET=

# Telegram (for intake form submissions)
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=

# Cloudinary (optional)
CLOUDINARY_CLOUD_NAME=
CLOUDINARY_API_KEY=
CLOUDINARY_API_SECRET=
```

### Frontend (`frontend/.env`)

```env
VITE_API_BASE_URL=http://127.0.0.1:8000
```

### Standalone Form Site (`form-site`)

For Vercel deployment:

```env
TELEGRAM_BOT_TOKEN=
TELEGRAM_CHAT_ID=
VITE_CLOUDINARY_CLOUD_NAME=
VITE_CLOUDINARY_UPLOAD_PRESET=
```

---

## Key Pages

- `/` — Home
- `/apartments` — Browse residences
- `/book` — Availability search and booking
- `/apartments/:id` — Apartment details
- `/auth` — Login / Register
- `/dashboard` — Guest dashboard
- `/admin` — Admin dashboard
- `/intake` — Management intake form (main app)

---

## Standalone Management Form

The `form-site/` folder is a separate deployment for collecting real apartment information from management.

It includes:
- a single-page intake form
- image upload support
- Telegram submission delivery
- Vercel serverless API endpoint (`/api/submit-intake`)

See:
- `form-site/README.md`
- `docs/TELEGRAM-SETUP.md`

---

## Testing

Backend tests:

```bash
cd backend
python -m pytest tests -q
```

Frontend build:

```bash
cd frontend
npm run build
```

Form site build:

```bash
cd form-site
npm run build
```

---

## Deployment Notes

- **Frontend:** can be deployed on Vercel
- **Backend:** can be deployed on Render / Railway / VPS
- **Form site:** deploy `form-site/` as its own Vercel project for the cleanest setup
- Configure CORS (`FRONTEND_URL`) and production environment variables before go-live
- Use real Paystack keys/webhook secrets in production

---

## Security Notes

- Never commit `.env` files or secrets
- Rotate any exposed tokens immediately
- Use webhook signature verification for Paystack in production
- Restrict admin credentials and use strong secrets in production

---

## Brand

**Topayinks Luxury Apartments**  
_A higher quality of living._

Benin City, Nigeria

---

## License

This project is proprietary to Topayinks Luxury Apartments unless otherwise stated.
