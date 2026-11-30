import { admin, cors, json, requireUser, HttpError, rateLimit, ensurePickupToken, mockPaymentsEnabled } from '../_shared/lib.ts'

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await requireUser(req)
    const db = admin()
    await rateLimit(db, `create-order:${user.id}`, 10, 60)

    const b = await req.json()
    if (!b.outlet_id || !b.pickup_slot_id || !Array.isArray(b.items) || b.items.length === 0 || b.items.length > 30)
      throw new HttpError(400, 'INVALID_REQUEST')
    if (!['ONLINE', 'PAY_AT_PICKUP'].includes(b.payment_method)) throw new HttpError(400, 'INVALID_PAYMENT_METHOD')

    const { data: prof } = await db.from('profiles').select('is_active, role').eq('id', user.id).single()
    if (!prof?.is_active) throw new HttpError(403, 'ACCOUNT_SUSPENDED')

    // Only ids + quantities are trusted from the client. Price, totals, capacity, availability: all in the DB function.
    const { data: order, error } = await db.rpc('create_order_atomic', {
      p_student: user.id, p_outlet: b.outlet_id, p_slot: b.pickup_slot_id,
      p_items: b.items.map((i: any) => ({ menu_item_id: i.menu_item_id, quantity: Number(i.quantity) })),
      p_payment_method: b.payment_method,
      p_instructions: b.special_instructions ?? null,
      p_idempotency_key: b.idempotency_key ?? null,
    })
    if (error) {
      const code = (error.message || '').split(':')[0].trim()
      const known: Record<string, string> = {
        SLOT_FULL: 'That pickup slot just filled up. Please pick another time.',
        SLOT_IN_PAST: 'That pickup time has passed. Please choose a later slot.',
        OUTLET_CLOSED: 'This outlet is temporarily closed.',
        OUTLET_UNAVAILABLE: 'This outlet is not accepting orders.',
        ITEM_UNAVAILABLE: 'An item in your cart is no longer available.',
        KITCHEN_CAPACITY_EXCEEDED: 'The kitchen is at capacity for that slot. Try a different time.',
      }
      throw new HttpError(known[code] ? 409 : 400, known[code] ? `${code}|${known[code]}` : error.message)
    }

    let razorpay: unknown = undefined
    if (order.payment_method === 'ONLINE') {
      const { data: existing } = await db.from('payments').select('*').eq('order_id', order.id).maybeSingle()
      if (existing) {
        razorpay = { key_id: Deno.env.get('RAZORPAY_KEY_ID') ?? 'mock', razorpay_order_id: existing.provider_order_id, amount: Math.round(order.total_amount * 100), mock: existing.is_mock }
      } else if (mockPaymentsEnabled()) {
        // MOCK MODE: no money moves. Order stays payment_status=PENDING until a mock confirmation, flagged is_mock.
        const pid = `mock_order_${order.id}`
        await db.from('payments').insert({ order_id: order.id, provider: 'mock', provider_order_id: pid, amount: order.total_amount, status: 'PENDING', is_mock: true })
        razorpay = { key_id: 'mock', razorpay_order_id: pid, amount: Math.round(order.total_amount * 100), mock: true }
      } else {
        const keyId = Deno.env.get('RAZORPAY_KEY_ID')!, secret = Deno.env.get('RAZORPAY_KEY_SECRET')!
        const r = await fetch('https://api.razorpay.com/v1/orders', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Basic ' + btoa(`${keyId}:${secret}`) },
          body: JSON.stringify({ amount: Math.round(order.total_amount * 100), currency: 'INR', receipt: order.order_number }),
        })
        if (!r.ok) {
          // Provider failed: don't leave a reserved slot + unpayable order behind until the sweeper runs.
          await db.from('orders').update({ order_status: 'EXPIRED', payment_status: 'FAILED' }).eq('id', order.id).eq('order_status', 'PLACED')
          await db.rpc('release_slot', { p_order: order.id })
          console.error('razorpay order create failed', r.status, await r.text())
          throw new HttpError(502, 'PAYMENT_PROVIDER_ERROR')
        }
        const ro = await r.json()
        await db.from('payments').insert({ order_id: order.id, provider: 'razorpay', provider_order_id: ro.id, amount: order.total_amount, status: 'PENDING' })
        razorpay = { key_id: keyId, razorpay_order_id: ro.id, amount: ro.amount, mock: false }
      }
    } else {
      // Pay at pickup: token available immediately; payment collected at counter
      await ensurePickupToken(db, order.id, new Date(new Date(order.scheduled_pickup_at).getTime() + 6 * 3600e3).toISOString())
    }
    return json({ order, razorpay })
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status)
    console.error(e); return json({ error: 'INTERNAL' }, 500)
  }
})
