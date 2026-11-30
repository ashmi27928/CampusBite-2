import { admin, asUser, cors, json, requireUser, HttpError, mockPaymentsEnabled } from '../_shared/lib.ts'

// Admin/vendor triggers refund for REFUND_PENDING orders. Final state REFUNDED arrives via the refund.processed webhook.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    await requireUser(req)
    const { order_id } = await req.json()
    const { data: o } = await asUser(req).from('orders').select('id, payment_status, outlet_id').eq('id', order_id).single() // RLS: vendor/admin only see theirs
    if (!o || o.payment_status !== 'REFUND_PENDING') throw new HttpError(409, 'NOT_REFUNDABLE')
    const db = admin()
    const { data: pay } = await db.from('payments').select('*').eq('order_id', order_id).single()
    if (pay.is_mock || mockPaymentsEnabled()) return json({ status: 'MOCK', note: 'Mock payment: nothing to refund.' })
    const auth = 'Basic ' + btoa(`${Deno.env.get('RAZORPAY_KEY_ID')}:${Deno.env.get('RAZORPAY_KEY_SECRET')}`)
    const r = await fetch(`https://api.razorpay.com/v1/payments/${pay.provider_payment_id}/refund`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: auth },
      body: JSON.stringify({ amount: Math.round(pay.amount * 100), receipt: `refund_${order_id}` }),
    })
    if (!r.ok) throw new HttpError(502, 'REFUND_FAILED')
    return json({ status: 'REFUND_INITIATED' })
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status)
    console.error(e); return json({ error: 'INTERNAL' }, 500)
  }
})
