import { admin, cors, json, requireUser, HttpError, hmacHex, timingSafeEqual, ensurePickupToken, mockPaymentsEnabled } from '../_shared/lib.ts'

// Client calls this after Razorpay checkout. The client's "success" is NOT trusted: we verify the signature.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await requireUser(req)
    const db = admin()
    const { order_id, razorpay_order_id, razorpay_payment_id, razorpay_signature, mock_confirm } = await req.json()

    const { data: order } = await db.from('orders').select('*').eq('id', order_id).eq('student_id', user.id).single()
    if (!order) throw new HttpError(404, 'ORDER_NOT_FOUND')
    const { data: pay } = await db.from('payments').select('*').eq('order_id', order_id).single()
    if (!pay) throw new HttpError(404, 'PAYMENT_NOT_FOUND')
    if (pay.status === 'PAID') return json({ status: 'PAID', duplicate: true }) // duplicate processing guard
    if (pay.provider_order_id !== razorpay_order_id) throw new HttpError(400, 'ORDER_MISMATCH')

    if (pay.is_mock) {
      if (!mockPaymentsEnabled() || !mock_confirm) throw new HttpError(400, 'MOCK_NOT_ALLOWED')
      // Mock: record clearly as mock; order payment_status stays PENDING so it is never presented as real revenue.
      await db.from('payments').update({ status: 'PENDING', provider_payment_id: `mock_${crypto.randomUUID()}`, verified_at: null }).eq('id', pay.id)
      await ensurePickupToken(db, order_id, new Date(new Date(order.scheduled_pickup_at).getTime() + 6 * 3600e3).toISOString())
      return json({ status: 'MOCK_CONFIRMED', note: 'Mock payment. No money was charged.' })
    }

    const secret = Deno.env.get('RAZORPAY_KEY_SECRET')!
    const expected = await hmacHex(secret, `${razorpay_order_id}|${razorpay_payment_id}`)
    if (!timingSafeEqual(expected, String(razorpay_signature ?? ''))) {
      await db.from('payments').update({ status: 'FAILED' }).eq('id', pay.id).neq('status', 'PAID')
      throw new HttpError(400, 'INVALID_SIGNATURE')
    }
    await markPaid(db, pay.id, order_id, razorpay_payment_id, order.scheduled_pickup_at)
    return json({ status: 'PAID' })
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status)
    console.error(e); return json({ error: 'INTERNAL' }, 500)
  }
})

async function markPaid(db: any, payId: string, orderId: string, providerPaymentId: string, pickupAt: string) {
  // Conditional update => exactly-once transition even under concurrent verify + webhook
  const { data } = await db.from('payments').update({ status: 'PAID', provider_payment_id: providerPaymentId, verified_at: new Date().toISOString() })
    .eq('id', payId).neq('status', 'PAID').select()
  if (data?.length) {
    await db.from('orders').update({ payment_status: 'PAID' }).eq('id', orderId)
    await ensurePickupToken(db, orderId, new Date(new Date(pickupAt).getTime() + 6 * 3600e3).toISOString())
  }
}
