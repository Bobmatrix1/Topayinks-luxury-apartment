# Production Setup Guide — Topayinks Luxury Apartments

Follow these steps before accepting real reservations or payments.

## 1. Firebase project (Firestore + Authentication)

1. Create a Firebase project at <https://console.firebase.google.com>.
2. **Authentication → Sign-in method**: enable **Email/Password** (and any other providers you want).
3. **Firestore Database**: create a database in production mode.
4. **Project settings → Service accounts → Generate new private key**. Keep the JSON secret off your machine's shared folders and never commit it.
5. Set in the backend environment:
   ```env
   ENVIRONMENT=production
   FIREBASE_PROJECT_ID=your-project-id
   FIREBASE_CREDENTIALS_JSON={"type":"service_account",...}   # single-line JSON, or use FIREBASE_CREDENTIALS_PATH
   FIREBASE_AUTH_ENABLED=true
   DEV_AUTH_ENABLED=false
   ADMIN_EMAILS=you@topayinks.com,manager@topayinks.com
   ```
6. Deploy `firestore.rules` (denies all direct client reads/writes; Admin SDK is the only data path):
   ```powershell
   firebase deploy --only firestore:rules
   ```
7. Set in `frontend/.env.local` (and Vercel project env vars):
   ```env
   VITE_FIREBASE_API_KEY=...
   VITE_FIREBASE_AUTH_DOMAIN=your-project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your-project-id
   VITE_FIREBASE_APP_ID=...
   VITE_FIREBASE_STORAGE_BUCKET=your-project.appspot.com
   ```
   When these are present, the frontend automatically signs users in with Firebase Auth and sends the ID token as `Authorization: Bearer <token>` to the FastAPI backend, which verifies signature/expiry/revocation via Firebase Admin SDK.

8. Grant admin role to your account: sign in once (the backend creates your `users/{email}` document), then either set `ADMIN_EMAILS` to include your email (checked on token creation) or update `users/{email}.role = "admin"` in Firestore. You can also set a Firebase custom claim `{ admin: true }`.

## 2. Paystack

1. Create/verify a Paystack account at <https://dashboard.paystack.com>.
2. Obtain your **Live Secret Key** (`sk_live_...`) and **Public Key** (`pk_live_...`).
3. Set backend env vars:
   ```env
   PAYSTACK_SECRET_KEY=sk_live_...
   PAYSTACK_PUBLIC_KEY=pk_live_...
   PAYSTACK_WEBHOOK_SECRET=your_webhook_signing_secret   # recommended; defaults to secret key
   DEV_PAYMENTS_ENABLED=false
   PAYMENT_MODE=full           # or deposit
   DEPOSIT_PERCENT=50
   HOLD_MINUTES=30
   ```
4. In Paystack **Settings → Webhooks**, add:
   `https://<your-render-service>.onrender.com/api/webhooks/paystack`
   The API validates `x-paystack-signature` (HMAC-SHA512 over the raw request body), deduplicates events, and verifies amounts and booking references server-side.

> Never put `PAYSTACK_SECRET_KEY` in the frontend. The public key is only needed if you replace the hosted Paystack checkout with inline Embed; this implementation uses Paystack's hosted checkout initialized entirely server-side.

## 3. Image storage (Cloudinary)

Admin image uploads require Cloudinary in production:
```env
CLOUDINARY_CLOUD_NAME=...
CLOUDINARY_API_KEY=...
CLOUDINARY_API_SECRET=...
```
Images are validated by MIME type and magic bytes (JPEG/PNG/WebP), capped at 5 MB, and uploaded via a signed Cloudinary request from the backend. Alternatively, replace the files in `frontend/public/images/` and redeploy.

## 4. Transactional email

Choose one:

- **Resend (simplest)**:
  ```env
  RESEND_API_KEY=re_...
  RESEND_FROM=Topayinks <reservations@your-verified-domain.com>
  ```
- **SMTP**:
  ```env
  SMTP_HOST=smtp.example.com
  SMTP_PORT=587
  SMTP_USER=...
  SMTP_PASSWORD=...
  SMTP_FROM=Topayinks <reservations@topayinks.com>
  SMTP_USE_TLS=true
  ```

If neither is configured, all emails are archived in **Admin → Support & Audit → Email Outbox** (development convenience; configure delivery before production).

## 5. Business details & content

Sign in as admin → **Admin → Content & Settings** and update:
- Real support phone, WhatsApp business number (digits only, e.g. `2348012345678`), support email
- Physical address, city, and embedded map URL (OpenStreetMap or Google Maps embed)
- Payment mode (full or deposit), deposit %, checkout hold minutes
- Homepage hero/about/experience copy, testimonials, offers, policies, FAQs (FAQs edit in `backend/app/db/seed.py` or via CMS API)

Also set backend `FRONTEND_URL=https://your-domain.com` and `CORS_ORIGINS=https://your-domain.com` so payment callback links point to your live site.

## 6. Hosting

**Frontend → Vercel**
- Framework preset: Vite
- Build command: `npm run build`, Output: `dist`
- Set `VITE_API_URL=https://<backend>.onrender.com/api` **or** keep `/api` and add a Vercel rewrite/proxy to the backend.
- `frontend/vercel.json` includes SPA rewrites and long-lived image caching.

**Backend → Render**
- Use `backend/render.yaml` (or Web Service: Python, root `backend`, build `pip install -r requirements.txt`, start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`).
- Add all backend environment variables in the Render dashboard as secrets.
- Health check path: `/health`.

## 7. Production safety checklist

- [ ] `ENVIRONMENT=production`
- [ ] `DEV_AUTH_ENABLED=false`, `DEV_PAYMENTS_ENABLED=false`
- [ ] Firestore configured + `firestore.rules` deployed
- [ ] Firebase Auth enabled + `ADMIN_EMAILS` set + admin role verified
- [ ] Paystack live keys + webhook registered and signature secret set
- [ ] Cloudinary configured for uploads
- [ ] Email delivery configured (Resend or SMTP)
- [ ] `CORS_ORIGINS` and `FRONTEND_URL` restricted to your domain
- [ ] Default `SEED_ADMIN_PASSWORD` changed / seed admin removed
- [ ] Rate limit tuned (`RATE_LIMIT_PER_MINUTE`); for multi-instance deployments, back the rate limiter with Redis
- [ ] Real room photographs uploaded and sample reviews replaced
