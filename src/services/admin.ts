import { supabase } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import type { AOrder } from '@/lib/analytics'
import type { OrderStatus, PaymentStatus, Profile, UserRole } from '@/types/database'

export interface AdminOrder extends AOrder {
  id: string; order_number: string; student: { full_name: string; email: string } | null
  payment_method: string
}
export interface OrderFilters { outletId?: string; date?: string; status?: OrderStatus; payment?: PaymentStatus }

const SEL = '*, outlet:outlets(name), student:profiles!student_id(full_name, email), order_items(item_name_snapshot, quantity, total_price)'

export async function getAdminOrders(f: OrderFilters = {}, limit = 300): Promise<AdminOrder[]> {
  let q = supabase.from('orders').select(SEL).order('created_at', { ascending: false }).limit(limit)
  if (f.outletId) q = q.eq('outlet_id', f.outletId)
  if (f.status) q = q.eq('order_status', f.status)
  if (f.payment) q = q.eq('payment_status', f.payment)
  if (f.date) { // a campus-local calendar day
    const start = new Date(`${f.date}T00:00:00+05:30`)
    q = q.gte('created_at', start.toISOString()).lt('created_at', new Date(start.getTime() + 86_400_000).toISOString())
  }
  const { data, error } = await q
  if (error) throw error
  return data as unknown as AdminOrder[]
}

export const ANALYTICS_ROW_CAP = 5000

/** Last `days` days of orders for dashboards (capped at 5000 rows; move to SQL aggregation if a campus outgrows that). */
export async function getAnalyticsOrders(days = 30): Promise<AdminOrder[]> {
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  const { data, error } = await supabase.from('orders').select(SEL).gte('created_at', since).order('created_at', { ascending: false }).limit(ANALYTICS_ROW_CAP)
  if (error) throw error
  return data as unknown as AdminOrder[]
}

export async function getCounts() {
  const [students, outlets] = await Promise.all([
    supabase.from('profiles').select('id', { count: 'exact', head: true }).eq('role', 'student'),
    supabase.from('outlets').select('id', { count: 'exact', head: true }).eq('is_active', true),
  ])
  if (students.error) throw students.error
  if (outlets.error) throw outlets.error
  return { students: students.count ?? 0, activeOutlets: outlets.count ?? 0 }
}

export async function getProfiles(role: UserRole): Promise<Profile[]> {
  const { data, error } = await supabase.from('profiles').select('*').eq('role', role).order('created_at', { ascending: false }).limit(1000)
  if (error) throw error
  return data as Profile[]
}

export async function setAccountActive(id: string, is_active: boolean) {
  const { error } = await supabase.from('profiles').update({ is_active }).eq('id', id)
  if (error) throw error
}

export async function getOutletVendors() {
  const { data, error } = await supabase.from('outlet_vendors').select('id, outlet_id, user_id, profile:profiles(full_name, email)')
  if (error) throw error
  return data as unknown as { id: string; outlet_id: string; user_id: string; profile: { full_name: string; email: string } | null }[]
}
export async function assignVendor(outletId: string, userId: string) {
  const { error } = await supabase.from('outlet_vendors').insert({ outlet_id: outletId, user_id: userId })
  if (error) throw error
}
export async function unassignVendor(id: string) {
  const { error } = await supabase.from('outlet_vendors').delete().eq('id', id)
  if (error) throw error
}

export async function createVendorAccount(input: { email: string; full_name: string; outlet_id?: string }) {
  const { data, error } = await supabase.functions.invoke('admin-create-vendor', { body: input })
  if (error) throw await friendlyError(error)
  return data as { user_id: string; email_sent: boolean }
}

export async function requestRefund(orderId: string) {
  const { data, error } = await supabase.functions.invoke('process-refund', { body: { order_id: orderId } })
  if (error) throw await friendlyError(error)
  return data as { status: string; note?: string }
}

export async function getSettings(): Promise<Record<string, string>> {
  const { data, error } = await supabase.from('platform_settings').select('key, value')
  if (error) throw error
  return Object.fromEntries((data as { key: string; value: string }[]).map(r => [r.key, r.value]))
}
export async function saveSettings(values: Record<string, string>) {
  for (const [key, value] of Object.entries(values)) {
    const { error } = await supabase.from('platform_settings').update({ value, updated_at: new Date().toISOString() }).eq('key', key)
    if (error) throw error
  }
}

export async function uploadOutletImage(file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Use a JPG, PNG or WebP image.')
  if (file.size > 2 * 1024 * 1024) throw new Error('Image must be under 2 MB.')
  const path = `${crypto.randomUUID()}.${file.type.split('/')[1]}`
  const { error } = await supabase.storage.from('outlet-images').upload(path, file, { contentType: file.type })
  if (error) throw error
  return supabase.storage.from('outlet-images').getPublicUrl(path).data.publicUrl
}
