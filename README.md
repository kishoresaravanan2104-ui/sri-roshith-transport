# SRI ROSHITH TRANSPORT — Transport & Fleet Management System

A complete, functional Transport Management System (TMS): public website + role-based web app
(Admin / Driver / Customer) covering vehicles, drivers, customers, bookings → trips → invoices,
accounts, maintenance, reports and notifications. All dashboard numbers come from the database —
there are no static placeholder business records.

## Quick start (Windows)

Prerequisite: **Node.js 22+** (https://nodejs.org). On the development machine used to build this
project, a portable Node is expected at `%LOCALAPPDATA%\Temp\opencode\nodeport` and the `.bat`
files below detect it automatically.

```bat
install.bat        :: installs server + client dependencies (first time only)
dev.bat            :: starts API (http://localhost:4000) + web app (http://localhost:5173)
build-and-start.bat:: builds the frontend, then serves everything from the API port (http://localhost:4000)
```

Manual equivalent:

```bash
npm run install:all
npm run dev:server   # terminal 1 — Express API + SQLite
npm run dev:client   # terminal 2 — Vite app (proxies /api to :4000)
# production:
npm run build && npm start
```

## Demo logins (labelled demo data — change before go-live!)

The database seeds clearly-labelled `(Demo)` records spread over the last ~5 months so charts and
reports are meaningful. Demo accounts can be autofilled from the login screen:

| Role  | Email                  | Password     |
|-------|------------------------|--------------|
| Admin | admin@sriroshith.in    | Admin@123    |

**Admin-only login:** there are no separate Driver/Customer logins — the Admin manages
all Staff (driver) and Customer operations from the single admin account.

> Change every password after first login (Settings → Security). To start with real data only:
> login as Admin → Settings → **Clear All Data & Start Fresh** (recreates only the admin account
> from `SRT_ADMIN_EMAIL` / `SRT_ADMIN_PASSWORD`), then add your real fleet/drivers/customers.

Forgot-password: generates a 6-digit code (15 min validity). In demo/development the code is shown
on screen; in production it is POSTed to your configured webhook (email/SMS provider) — see
Settings → Integrations.

## What's inside

```
sri-roshith-transport/
├── client/            React 19 + TypeScript + Tailwind CSS v4 + Vite + Recharts + Lucide
│   └── src/
│       ├── App.tsx            role-based app shell, sidebar, toasts, session
│       ├── pages/PublicSite.tsx   Home / About / Services / Vehicles / Book / Track / Contact
│       ├── pages/AuthPage.tsx     Admin/Driver/Customer login, register, forgot password
│       ├── pages/Dashboard.tsx    live KPIs + revenue/trips charts
│       ├── pages/Bookings.tsx   booking workflow, print, WhatsApp, trip & invoice actions
│       ├── pages/Trips.tsx      trip lifecycle, expenses, maps, driver location sharing
│       ├── pages/Tracking.tsx   route maps + honest live-GPS status (no fake tracking)
│       ├── pages/Accounts.tsx   income / expenses / profit / pending (day-week-month filters)
│       ├── pages/Invoices.tsx   ₹ GST invoice generator (print/PDF, WhatsApp share)
│       ├── pages/Reports.tsx    9 report types with CSV / Excel / print export
│       ├── pages/Notifications.tsx  expiry, booking, trip, payment alerts
│       └── pages/SettingsPage.tsx   company, integrations, security, demo-data controls
├── server/            Express API + SQLite (node:sqlite), scrypt passwords, HMAC tokens, RBAC
│   ├── index.js       REST API: /api/auth, /bookings, /trips (+location), /payments,
│   │                  /expenses, /invoices, /notifications, /dashboard, /reports,
│   │                  /settings, /public/* (plus read-only vehicle/driver/customer lists
│   │                  shared with Bookings/Trips/Reports; management modules removed)
│   └── db.js          schema + demo seed + expiry/service alert generator
├── database/schema.sql  PostgreSQL/Supabase production schema with RLS (mirrors SQLite)
├── .env.example       required environment variables (no secrets in code)
└── dev.bat / build-and-start.bat / install.bat
```

## Workflows

- **Booking → Trip → Invoice:** Create/confirm a booking → assign vehicle+driver → *Create Trip*
  (route icon) → driver updates Picked Up → In Transit → Delivered (ending KM recorded) →
  *Generate Invoice* from the booking (transport charge auto-filled; advance paid and balance due
  recalculate live from payment records) → Print/PDF or WhatsApp the customer.
- **Admin-only operations:** separate Driver/Customer logins and the Vehicles, Drivers, Customers
  and Maintenance management modules were removed. The Admin creates/confirms bookings (customers
  can be quick-created from the booking form), assigns vehicles/drivers from the shared records,
  updates trip statuses and expenses, and shares invoices — all from the one admin account.
  The public website still accepts booking requests and shipment tracking (Booking ID + phone)
  without any account login.
- **Alerts:** expiry/service reminders are generated automatically (30-day window) and shown on
  the Notifications page.

## Money rules

- Booking *Balance* = Transport Charge − Σ payments for that booking.
- Invoice *Total* = Transport + Additional + GST% (CGST/SGST split shown); *Balance Due* = Total − paid.
- Profit (period & all-time) = Σ payments − Σ expenses. Reports filter by date range.

## Integrations (Settings screen explains each)

| Integration | Status / how to connect |
|---|---|
| Database | Runs now on SQLite (`server/data/srt.db`). For production Postgres/Supabase: run `database/schema.sql`, set `SUPABASE_URL`/`SUPABASE_ANON_KEY`, point the API at it. |
| Google Maps | Pickup/delivery/driver-location embeds + directions links work with **no key**. Add a key for advanced JS API features. |
| WhatsApp | Share buttons use `wa.me` deep links with your company number — works immediately. Automated messages need a WhatsApp Business provider via the webhook setting. |
| Email/SMS reset codes | Webhook setting receives `{email, code}`; demo mode shows the code on screen. |
| Live GPS devices | Driver browser-share works today. Telematics providers should POST `{lat,lng}` to `/api/trips/:id/location` with a service token. |

## Production checklist

1. Set strong `AUTH_SECRET`, `SRT_ADMIN_PASSWORD` (and driver/customer seed passwords) in hosting env vars — never commit them.
2. `NODE_ENV=production`, run behind HTTPS (`npm run build && npm start` serves the built frontend from the same port).
3. Clear demo data, change all passwords.
4. Create the Supabase project, apply `database/schema.sql`, create your admin profile, restrict keys.
5. Back up `server/data/srt.db` (or your Postgres) regularly.

## Tech stack

React 19 · TypeScript · Tailwind CSS v4 · Vite · Recharts · Lucide · Express 4 · SQLite
(`node:sqlite`, mirrors the Postgres schema) · Supabase/PostgreSQL-ready schema with RLS.
