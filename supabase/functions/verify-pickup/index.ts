import { asUser, cors, json, requireUser, HttpError, sha256Hex, admin, rateLimit } from '../_shared/lib.ts'

// Vendor scans QR. Hash is looked up and every rule is enforced inside verify_pickup() under the vendor's JWT,
// so is_vendor_of() authorization applies. Order flips to COLLECTED only on success.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await requireUser(req)
    await rateLimit(admin(), `verify-pickup:${user.id}`, 60, 60)
    const { outlet_id, token } = await req.json()
    if (!outlet_id || typeof token !== 'string' || token.length > 128) throw new HttpError(400, 'INVALID_REQUEST')
    const { data, error } = await asUser(req).rpc('verify_pickup', { p_outlet: outlet_id, p_token_hash: await sha256Hex(token.trim()) })
    if (error) {
      const code = error.message.split(':')[0]
      const msg: Record<string, string> = {
        INVALID_TOKEN: 'QR code not recognised.', WRONG_OUTLET: 'This order belongs to a different outlet.',
        ALREADY_COLLECTED: 'This order was already collected.', NOT_READY: 'Order is not ready yet (student arrived early).',
        PICKUP_EXPIRED: 'Pickup window has passed (grace period over).', FORBIDDEN: 'Not authorised for this outlet.',
      }
      throw new HttpError(code === 'FORBIDDEN' ? 403 : 409, msg[code] ?? error.message)
    }
    return json({ order: data })
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status)
    console.error(e); return json({ error: 'INTERNAL' }, 500)
  }
})
