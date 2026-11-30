import { createClient, SupabaseClient } from 'https://esm.sh/@supabase/supabase-js@2'

export const cors = {
  'Access-Control-Allow-Origin': Deno.env.get('ALLOWED_ORIGIN') ?? '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

export const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

export const admin = (): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)

/** Client scoped to the caller's JWT (RLS applies). */
export const asUser = (req: Request): SupabaseClient =>
  createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_ANON_KEY')!, {
    global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } },
  })

export async function requireUser(req: Request) {
  const { data, error } = await asUser(req).auth.getUser()
  if (error || !data.user) throw new HttpError(401, 'UNAUTHENTICATED')
  return data.user
}

export class HttpError extends Error {
  constructor(public status: number, message: string) { super(message) }
}

const enc = new TextEncoder()
const hex = (b: ArrayBuffer) => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('')

export async function hmacHex(secret: string, msg: string) {
  const key = await crypto.subtle.importKey('raw', enc.encode(secret), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign'])
  return hex(await crypto.subtle.sign('HMAC', key, enc.encode(msg)))
}
export async function sha256Hex(msg: string) { return hex(await crypto.subtle.digest('SHA-256', enc.encode(msg))) }

export function timingSafeEqual(a: string, b: string) {
  if (a.length !== b.length) return false
  let r = 0
  for (let i = 0; i < a.length; i++) r |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return r === 0
}

/** Opaque pickup token: HMAC(order_id) — no student info, not guessable, re-derivable by server only. */
export async function derivePickupToken(orderId: string) {
  const secret = Deno.env.get('PICKUP_TOKEN_SECRET')
  if (!secret) throw new HttpError(500, 'PICKUP_TOKEN_SECRET not configured')
  return (await hmacHex(secret, `pickup:${orderId}`)).slice(0, 40)
}

/** Idempotently create the token row (only hash stored). */
export async function ensurePickupToken(db: SupabaseClient, orderId: string, expiresAt: string) {
  const token = await derivePickupToken(orderId)
  const token_hash = await sha256Hex(token)
  await db.from('pickup_tokens').upsert({ order_id: orderId, token_hash, expires_at: expiresAt }, { onConflict: 'order_id', ignoreDuplicates: true })
  return token
}

/** Simple DB-backed fixed-window rate limit (per user+action). Uses webhook_events as a cheap counter store. */
export async function rateLimit(db: SupabaseClient, key: string, max: number, windowSec: number) {
  const bucket = Math.floor(Date.now() / (windowSec * 1000))
  const id = `rl:${key}:${bucket}`
  const { error } = await db.from('webhook_events').insert({ event_id: id, provider: 'ratelimit' })
  // First hit inserts; repeated hits within the bucket are counted via suffixed ids
  if (!error) return
  for (let i = 1; i < max; i++) {
    const r = await db.from('webhook_events').insert({ event_id: `${id}:${i}`, provider: 'ratelimit' })
    if (!r.error) return
  }
  throw new HttpError(429, 'RATE_LIMITED')
}

export const mockPaymentsEnabled = () => Deno.env.get('PAYMENT_MODE') !== 'razorpay'
