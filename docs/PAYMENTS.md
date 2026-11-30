# Payments

Flow (online): browser → `create-order` (server re-prices, reserves slot, creates a Razorpay order) → Razorpay Checkout → browser sends the result to
`verify-payment` → server checks the HMAC signature → payment/order marked **PAID**. The browser saying "success" is never trusted.
`razorpay-webhook` is the backup path; duplicate webhooks are ignored (`webhook_events` unique event id), and payment rows are unique per provider order.

## Modes
| `PAYMENT_MODE` | Behaviour |
|---|---|
| anything except `razorpay` (default) | **Mock.** No money moves. The UI shows "MOCK PAYMENT · DEVELOPMENT ONLY"; orders stay **payment pending**, never "paid". |
| `razorpay` | Real Razorpay. Requires the three secrets below. |

## Go live
1. Razorpay dashboard → API keys (start with **test mode**). `supabase secrets set PAYMENT_MODE=razorpay RAZORPAY_KEY_ID=… RAZORPAY_KEY_SECRET=… RAZORPAY_WEBHOOK_SECRET=…`
2. Webhook URL: `https://<ref>.supabase.co/functions/v1/razorpay-webhook`, events `payment.captured`, `payment.failed`, `refund.processed`; use the same secret.
3. Test a payment, a failed payment (cancel the popup), and a duplicate webhook (resend from the dashboard) before switching to live keys.

## Deploy the payment functions
```
supabase functions deploy     # all functions; razorpay-webhook has verify_jwt=false in supabase/config.toml (Razorpay has no Supabase login; it is HMAC-verified)
```
`resume-payment` powers the **Pay now** button on an unpaid online order (popup closed / card declined). Unpaid online orders are released after 15 minutes (migration 010).

## Checklist (use Razorpay TEST keys first)
1. Successful test payment → order shows **PAID**, QR appears.
2. Close the popup → order stays pending, **Pay now** reopens the same payment.
3. Use Razorpay's failing test card → pending, no QR; retry works.
4. Resend the `payment.captured` webhook from the dashboard → no double effect (`duplicate: true`).
5. Reject a PAID order as vendor → **REFUND_PENDING** → Admin → Orders → Refund → `REFUNDED` after the `refund.processed` webhook.
6. Leave an online order unpaid 15+ min → it becomes **EXPIRED** and the slot reopens.

## Refunds
Rejected orders and eligible cancellations that were **PAID** become `REFUND_PENDING`. Admin → Orders shows a **Refund** button that calls `process-refund`;
the final `REFUNDED` state arrives from the `refund.processed` webhook. Policy values (cutoff minutes, text) live in Admin → Settings.
Card details are never stored or handled by this app.
