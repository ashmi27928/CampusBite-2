import { admin, cors, json, hmacHex, timingSafeEqual, ensurePickupToken } from '../_shared/lib.ts'

// Configure in Razorpay dashboard: events payment.captured, payment.failed, refund.processed. Deploy with --no-verify-jwt.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  const raw = await req.text()
  const secret = Deno.env.get('RAZORPAY_WEBHOOK_SECRET')
  if (!secret) return json({ error: 'WEBHOOK_NOT_CONFIGURED' }, 500)
  const sig = req.headers.get('x-razorpay-signature') ?? ''
  if (!timingSafeEqual(await hmacHex(secret, raw), sig)) return json({ error: 'INVALID_SIGNATURE' }, 400)

  const db = admin()
  const eventId = req.headers.get('x-razorpay-event-id')
  if (!eventId) return json({ error: 'MISSING_EVENT_ID' }, 400)
  // Duplicate webhook delivery: primary-key conflict => already processed
  const { error: dup } = await db.from('webhook_events').insert({ event_id: eventId, provider: 'razorpay' })
  if (dup) return json({ ok: true, duplicate: true })

  const evt = JSON.parse(raw)
  const p = evt.payload?.payment?.entity
  try {
    if (evt.event === 'payment.captured' && p) {
      const { data: pay } = await db.from('payments').select('*').eq('provider_order_id', p.order_id).maybeSingle()
      if (pay && Math.round(pay.amount * 100) === p.amount) {
        const { data } = await db.from('payments').update({ status: 'PAID', provider_payment_id: p.id, verified_at: new Date().toISOString() }).eq('id', pay.id).neq('status', 'PAID').select()
        if (data?.length) {
          const { data: o } = await db.from('orders').update({ payment_status: 'PAID' }).eq('id', pay.order_id).select().single()
          await ensurePickupToken(db, pay.order_id, new Date(new Date(o.scheduled_pickup_at).getTime() + 6 * 3600e3).toISOString())
        }
      }
    } else if (evt.event === 'payment.failed' && p) {
      await db.from('payments').update({ status: 'FAILED' }).eq('provider_order_id', p.order_id).neq('status', 'PAID')
    } else if (evt.event === 'refund.processed') {
      const pid = evt.payload?.refund?.entity?.payment_id
      const { data: pay } = await db.from('payments').update({ status: 'REFUNDED' }).eq('provider_payment_id', pid).select().maybeSingle()
      if (pay) await db.from('orders').update({ payment_status: 'REFUNDED' }).eq('id', pay.order_id)
    }
  } catch (e) {
    console.error(e)
    await db.from('webhook_events').delete().eq('event_id', eventId) // allow provider retry
    return json({ error: 'PROCESSING_FAILED' }, 500)
  }
  return json({ ok: true })
})
