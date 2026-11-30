import { admin, cors, json, requireUser, HttpError, rateLimit, mockPaymentsEnabled } from '../_shared/lib.ts'

// Lets a student re-open Razorpay Checkout for an online order whose payment is still pending (popup closed, card declined).
// Returns the SAME Razorpay order, so the amount is the server-priced total and a second charge for the order is impossible
// (Razorpay rejects a second capture on a paid order, and verify-payment/webhook are exactly-once).
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await requireUser(req)
    const db = admin()
    await rateLimit(db, `resume-payment:${user.id}`, 10, 60)
    const { order_id } = await req.json()
    const { data: order } = await db.from('orders').select('*').eq('id', order_id).eq('student_id', user.id).maybeSingle()
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND')
    if (order.payment_method !== 'ONLINE' || order.payment_status !== 'PENDING' || !['PLACED', 'ACCEPTED'].includes(order.order_status))
      throw new HttpError(409, 'NOT_PAYABLE')
    if (new Date(order.scheduled_pickup_at).getTime() <= Date.now()) throw new HttpError(409, 'NOT_PAYABLE')
    const { data: pay } = await db.from('payments').select('*').eq('order_id', order.id).maybeSingle()
    if (!pay || pay.status === 'PAID') throw new HttpError(409, 'NOT_PAYABLE')
    if (pay.is_mock !== mockPaymentsEnabled()) throw new HttpError(409, 'NOT_PAYABLE') // payment mode changed since the order was made
    return json({ razorpay: { key_id: pay.is_mock ? 'mock' : Deno.env.get('RAZORPAY_KEY_ID'), razorpay_order_id: pay.provider_order_id, amount: Math.round(Number(order.total_amount) * 100), mock: pay.is_mock } })
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status)
    console.error(e); return json({ error: 'INTERNAL' }, 500)
  }
})
