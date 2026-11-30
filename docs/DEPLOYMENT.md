# Deployment runbook (do these in order)

**Backend:** Supabase. **Frontend:** Vercel. **Source:** GitHub. Total time: about 30 minutes plus Razorpay approval if you go live with real money.
Never put the Supabase **service-role key** or any Razorpay **secret** in Vercel or in the frontend. Only the two `VITE_` values go there.

## 1. Supabase project
1. Create a project; note the **Project URL**, **anon key** and **project ref** (Project Settings → API).
2. SQL Editor → paste and run **`supabase/deploy/1_schema.sql`** (all migrations 001–012 except the demo seed). Run it once on a fresh project.
   * Want sample outlets to click around with? Also run `supabase/deploy/2_demo_data.sql` (three outlets marked `[DEMO]`). **Skip it for a real launch** and create outlets in Admin → Outlets.
   * Regenerate these files with `./scripts/build-sql-bundle.sh` if you ever add a migration. (Using the CLI instead: `supabase link --project-ref <ref> && supabase db push`.)
3. Database → Extensions: enable **pg_cron** (reminders, missed-pickup expiry, abandoned-payment expiry). Then check `select jobname, schedule from cron.job;` shows 3 `campusbite-*` jobs. If it was off when you ran the SQL, enable it and run the last block of migrations 007 and 010 again.
4. Authentication → Providers: Email on, **Confirm email ON**. Authentication → URL configuration: Site URL = your final site URL; add redirect URLs `https://<domain>/login` and `https://<domain>/reset-password` (plus `http://localhost:5173` for development).
5. Realtime: Database → Replication shows `orders`, `notifications`, `pickup_slots` (created by migration 003).

## 2. Edge functions
```bash
npm i -g supabase && supabase login && supabase link --project-ref YOUR_REF
supabase secrets set PICKUP_TOKEN_SECRET=$(openssl rand -hex 32) PAYMENT_MODE=mock \
  SITE_URL=https://YOUR-DOMAIN ALLOWED_ORIGIN=https://YOUR-DOMAIN
supabase functions deploy
```
`supabase/config.toml` already switches JWT checking off for `razorpay-webhook` only (it verifies Razorpay's HMAC itself).
Check Edge Functions in the dashboard: 8 functions listed (create-order, verify-payment, resume-payment, razorpay-webhook, verify-pickup, get-pickup-token, process-refund, admin-create-vendor).

## 3. Vercel
1. Push the repo to GitHub, then Vercel → New Project → import it. Framework Vite, build `npm run build`, output `dist` (auto-detected).
2. Environment variables (Production and Preview): `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Nothing else.
3. Deploy. `vercel.json` handles deep-link rewrites, security headers and asset caching.
4. Put the final Vercel/custom domain into Supabase Auth URLs (step 1.4) and `SITE_URL`/`ALLOWED_ORIGIN` (step 2), then `supabase functions deploy` again if you changed them.

## 4. First admin and real data
1. Open the site, register with your college email, confirm it from your inbox.
2. SQL Editor: `update profiles set role = 'admin' where email = 'you@college.edu';` then sign out and in.
3. Admin → Settings: set **Allowed email domains** (e.g. `college.edu`). Empty means anyone can register.
4. Admin → Outlets: create each outlet, set hours, slot length and kitchen capacity. Admin → Vendors: create a vendor account per outlet (they get a password-set email).
5. Vendors add menu items (with prep minutes) in their dashboard.

## 5. Payments
Stay on `PAYMENT_MODE=mock` (or offer pay-at-pickup only) until you have walked through `docs/PAYMENTS.md` with Razorpay **test** keys. Then set the live keys and webhook.

## 6. Go-live checklist
- [ ] `1_schema.sql` ran without errors; `select count(*) from cron.job;` returns 3
- [ ] Confirm email is on; allowed email domains set; a non-college email is refused at sign-up
- [ ] First admin created; demo outlets removed or not loaded; each vendor can only see their own outlet
- [ ] Smoke test from `docs/SETUP.md` section 5 done on the live URL (student order → vendor accept → ready → QR scan)
- [ ] Razorpay test checklist done; webhook resend shows `duplicate: true`; then live keys set
- [ ] Supabase backups / PITR on (paid plans) and the free-plan pause policy understood
- [ ] CI is green on GitHub (web build + 71 database checks)
