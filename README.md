# CampusBite

Campus food ordering with **scheduled pickup**: students order ahead and pick a pickup slot, kitchens prepare each order
based on its prep time and kitchen capacity, and food is collected with a QR code. Multi-outlet, with student, vendor and admin apps.

**Stack:** React + TypeScript + Vite, Tailwind, TanStack Query, React Hook Form + Zod · Supabase (Auth, Postgres + RLS, Realtime, Storage, Edge Functions) · Razorpay (with a clearly-labelled mock mode) · Vercel.

## How it works (the core idea)
| Step | Where it happens |
|---|---|
| Student picks a slot; slot capacity is reserved under a row lock | `create_order_atomic()` in Postgres (`002_functions.sql`) – safe under simultaneous bookings |
| Prices, availability, outlet hours and kitchen load are re-checked | server side, never trusted from the browser |
| Kitchen start time = pickup − workload ÷ capacity | `computePrepStart` (`src/lib/scheduling`), mirrored in SQL |
| Vendor accepts → prepares → ready; invalid transitions rejected | `transition_order()` |
| Student shows an opaque QR; vendor verifies; order → COLLECTED | `verify-pickup` edge function + `verify_pickup()` |
| Reminders and missed-pickup expiry | `notify_upcoming_pickups()`, `expire_uncollected()` (pg_cron, migrations 007, 010) |
| Unpaid online orders expire after 15 min and free their slot; late payments are flagged for refund | `expire_abandoned_payments()` + `guard_late_payment` trigger (migration 010) |

## Quick start
```bash
npm install
cp .env.example .env        # fill VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
npm run dev                 # http://localhost:5173
npm test                    # unit tests (scheduling, kitchen queue, analytics, validation)
```
Full backend setup: **[docs/SETUP.md](docs/SETUP.md)** · Payments: **[docs/PAYMENTS.md](docs/PAYMENTS.md)** · Deploy: **[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md)**

## Roles & routes
* **Student** `/student/*` – dashboard, outlets, cart, checkout, orders (+realtime tracking & QR), notifications, profile
* **Vendor** `/vendor/*` – overview, incoming orders, kitchen queue + QR verify, menu, settings, analytics (own outlet only)
* **Admin** `/admin/*` – overview, outlets, vendors, students, orders, analytics, feedback, platform settings
Frontend route guards are UX only. **Authorization is enforced by Row Level Security and SECURITY DEFINER functions.**

## Project layout
```
src/components/{common,layout,student,vendor,admin,ui}   src/pages/{public,student,vendor,admin}
src/lib/scheduling  kitchen.ts  analytics.ts              pure, unit-tested business logic
src/services  src/hooks  src/contexts  src/schemas        typed API, queries, auth/cart, Zod
supabase/migrations/001-012 supabase/functions/*         schema, RLS, atomic functions, edge functions
```

## Demo data
`004_seed_demo.sql` inserts three **[DEMO]** outlets (Night Canteen, Slice of Life Cafe, T Cafe) and example settings.
Delete or edit them from the admin Outlets page before real use. No analytics are fabricated: charts are computed from real orders.

## Known limitations
* Single campus, time zone fixed to Asia/Kolkata (SQL + `CAMPUS_TZ_OFFSET`).
* A vendor with several outlets sees only the first.
* Unpaid online orders expire after 15 minutes (slot released); a late payment is flagged for refund. "Pay now" retry uses `resume-payment`.
* Admin analytics aggregate in the browser over the last 30 days / 5,000 orders; move to SQL views for a larger campus.
* Push notifications are not implemented (in-app + realtime only); the notification layer is isolated so they can be added.
* The 71-check database suite (`supabase/tests/run.sh`) passes on Postgres 16, but the app has not yet been exercised against a live Supabase project, the edge functions, or a Razorpay account; follow SETUP.md and test in mock mode first.
