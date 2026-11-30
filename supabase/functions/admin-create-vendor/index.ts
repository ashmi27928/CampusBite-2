import { admin, asUser, cors, json, requireUser, HttpError, rateLimit } from '../_shared/lib.ts'

// Admin-only. Creates a vendor auth user (service role), optionally links to an outlet, and emails a set-password link.
// The caller's admin role is checked from the profiles table via their own JWT (RLS) - never from the request body.
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  try {
    const user = await requireUser(req)
    const db = admin()
    await rateLimit(db, `admin-create-vendor:${user.id}`, 10, 60)
    const { data: me } = await asUser(req).from('profiles').select('role, is_active').eq('id', user.id).single()
    if (me?.role !== 'admin' || !me.is_active) throw new HttpError(403, 'FORBIDDEN')

    const { email, full_name, outlet_id } = await req.json()
    if (typeof email !== 'string' || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 200) throw new HttpError(400, 'INVALID_EMAIL')
    if (typeof full_name !== 'string' || full_name.trim().length < 2 || full_name.length > 100) throw new HttpError(400, 'INVALID_NAME')

    const password = crypto.randomUUID() + crypto.randomUUID() // never shown; the vendor sets their own via the emailed link
    const { data: created, error } = await db.auth.admin.createUser({
      email: email.trim().toLowerCase(), password, email_confirm: true,
      user_metadata: { full_name: full_name.trim() }, app_metadata: { provisioned_role: 'vendor' },
    })
    if (error || !created.user) throw new HttpError(409, error?.message?.includes('already') ? 'EMAIL_EXISTS' : 'CREATE_FAILED')

    if (outlet_id) {
      const { error: linkErr } = await db.from('outlet_vendors').insert({ outlet_id, user_id: created.user.id })
      if (linkErr) throw new HttpError(409, 'OUTLET_LINK_FAILED')
    }
    const { error: mailErr } = await db.auth.resetPasswordForEmail(email.trim().toLowerCase(), { redirectTo: `${Deno.env.get('SITE_URL') ?? ''}/reset-password` })
    return json({ user_id: created.user.id, email_sent: !mailErr })
  } catch (e) {
    if (e instanceof HttpError) return json({ error: e.message }, e.status)
    console.error(e); return json({ error: 'INTERNAL' }, 500)
  }
})
