# Setup

## 1. Supabase project
1. Create a project at supabase.com. Note the **Project URL**, **anon key**, and **project ref**.
2. **Easiest:** paste `supabase/deploy/1_schema.sql` (everything except demo data) into the SQL editor; add `2_demo_data.sql` only for sample outlets. Or run, **in order**, every file in `supabase/migrations/` (`001` … `012`; 008–011 are bug fixes found by the DB test suite, so do not skip them). (Or `supabase db push` with the CLI.)
   * `007` tries to enable **pg_cron** for pickup reminders and missed-pickup expiry. If it prints a notice that pg_cron is unavailable,
     enable it under *Database → Extensions* and re-run the last block, or call `notify_upcoming_pickups()` / `expire_uncollected()` from a scheduled Edge Function.
3. *Authentication → Providers*: enable Email. In development you may disable "Confirm email"; keep it **on** in production.
4. *Authentication → URL configuration*: add your site URL(s) (`http://localhost:5173`, your Vercel URL) and the `/reset-password` redirect.
5. *Realtime*: migration `003` adds `orders`, `notifications`, `pickup_slots` to the realtime publication; verify under *Database → Replication*.
6. Storage buckets `menu-images` and `outlet-images` are created by `003`.

## 2. Allowed college email domains
Admin → Settings → "Allowed college email domains" (e.g. `college.edu`). Empty = any email (development only).
This is enforced **in the database** (`handle_new_user`), not just the form.

## 3. Create the first admin
Sign-ups are always `student`. Register normally, then promote that account in the SQL editor (only the database owner can do this):
```sql
update profiles set role = 'admin' where email = 'you@college.edu';
```
After that, create vendor accounts from **Admin → Vendors** (needs the `admin-create-vendor` function deployed). To link an existing user instead:
set `profiles.role='vendor'` and add an `outlet_vendors` row, or use Admin → Outlets → "Assign vendor".

## 4. Edge functions
```bash
npm i -g supabase && supabase login && supabase link --project-ref YOUR_REF
supabase secrets set PICKUP_TOKEN_SECRET=$(openssl rand -hex 32) PAYMENT_MODE=mock \
  SITE_URL=http://localhost:5173 ALLOWED_ORIGIN=http://localhost:5173
supabase functions deploy          # deploys every function; verify_jwt for razorpay-webhook is set in supabase/config.toml
```
`SUPABASE_URL`, `SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` are injected automatically. **Never** expose the service-role key or Razorpay secret in the frontend.
`razorpay-webhook` runs with JWT verification off (set in `supabase/config.toml`); it authenticates callers by HMAC signature instead.

## 5. Smoke test (mock payments)
1. Register a student → browse Night Canteen → add items → checkout → pick a slot → place order.
2. Log in as a vendor assigned to the outlet → Orders → Accept → Kitchen → Start preparing → Mark ready.
3. As the student open the order: QR appears; as the vendor paste the code into *Verify pickup* → order becomes COLLECTED.
4. Try the edge cases: book a full slot, cancel after preparation starts, reject without a reason, scan an already-collected code.

## Tests
`npm test` covers scheduling, kitchen queue, analytics, validation. Database-level concurrency (two students, last slot) should also be verified
against your project: fire two simultaneous `create-order` calls for a slot with one seat left; exactly one must succeed.

## Database tests
`supabase/tests/run.sh` builds a scratch Postgres database (with a small Supabase shim), applies every migration and checks pricing,
idempotency, RLS, the order state machine, QR pickup, sweepers, and real parallel races (8 students for one seat, duplicate submits,
two vendors scanning one QR). Run: `PGHOST=localhost PGUSER=postgres ./supabase/tests/run.sh` (needs a Postgres 15+ superuser; it creates/drops database `cb_test`).
