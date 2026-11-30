import { admin, asUser, cors, json, requireUser, HttpError, derivePickupToken } from '../_shared/lib.ts'

// Returns the QR payload for the student's own order, only when eligible.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await requireUser(req)
    const { order_id } = await req.json()
    const { data: o } = await asUser(req).from('orders').select('id, order_status, payment_method, payment_status').eq('id', order_id).single() // RLS: own orders
    if (!o) throw new HttpError(404, 'ORDER_NOT_FOUND')
    if (!['PLACED', 'ACCEPTED', 'PREPARING', 'READY'].includes(o.order_status)) throw new HttpError(409, 'NOT_ELIGIBLE')
    const { data: t } = await admin().from('pickup_tokens').select('order_id').eq('order_id', o.id).maybeSingle()
    if (!t) throw new HttpError(409, o.payment_method === 'ONLINE' ? 'AWAITING_PAYMENT' : 'NOT_ELIGIBLE')
    void user
    return json({ token: await derivePickupToken(o.id) })
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status)
    console.error(e); return json({ error: 'INTERNAL' }, 500)
  }
})
