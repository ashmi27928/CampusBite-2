import { supabase } from '@/lib/supabase'
import type { Database, MenuCategory, MenuItem, Outlet, VendorOrder } from '@/types/database'

type ItemInsert = Database['public']['Tables']['menu_items']['Insert']

/** The outlet(s) this vendor is assigned to. RLS also restricts everything else to these outlets. */
export async function getVendorOutlets(userId: string): Promise<Outlet[]> {
  const { data, error } = await supabase.from('outlet_vendors').select('outlet:outlets(*)').eq('user_id', userId)
  if (error) throw error
  return (data as unknown as { outlet: Outlet }[]).map(r => r.outlet).filter(Boolean)
}

/** Live order list: the most recent 1000 orders from the last 30 days, returned oldest-first.
 *  (Previously ascending + limit 500 returned the OLDEST rows, so a busy outlet stopped seeing new orders.) */
export async function getOutletOrders(outletId: string): Promise<VendorOrder[]> {
  const since = new Date(Date.now() - 30 * 86_400_000).toISOString()
  const { data, error } = await supabase.from('orders')
    .select('*, student:profiles!student_id(full_name, student_id, email), order_items(*)')
    .eq('outlet_id', outletId).gte('scheduled_pickup_at', since)
    .order('scheduled_pickup_at', { ascending: false }).limit(1000)
  if (error) throw error
  return (data as unknown as VendorOrder[]).reverse()
}

export const ANALYTICS_ROW_CAP = 5000

/** Orders for vendor analytics over the last `days` days (newest first, capped; callers show a notice when capped). */
export async function getOutletAnalyticsOrders(outletId: string, days: number) {
  const since = new Date(Date.now() - days * 86_400_000).toISOString()
  const { data, error } = await supabase.from('orders')
    .select('outlet_id, order_status, payment_status, total_amount, scheduled_pickup_at, created_at, order_items(item_name_snapshot, quantity)')
    .eq('outlet_id', outletId).gte('created_at', since)
    .order('created_at', { ascending: false }).limit(ANALYTICS_ROW_CAP)
  if (error) throw error
  return data as unknown as import('@/lib/analytics').AOrder[]
}

export async function getVendorMenu(outletId: string) {
  const [items, cats] = await Promise.all([
    supabase.from('menu_items').select('*').eq('outlet_id', outletId).order('name'),
    supabase.from('menu_categories').select('*').eq('outlet_id', outletId).order('sort_order'),
  ])
  if (items.error) throw items.error
  if (cats.error) throw cats.error
  return { items: items.data as MenuItem[], categories: cats.data as MenuCategory[] }
}

export async function saveMenuItem(item: ItemInsert, id?: string) {
  const q = id ? supabase.from('menu_items').update(item).eq('id', id) : supabase.from('menu_items').insert(item)
  const { data, error } = await q.select().single()
  if (error) throw error
  return data as MenuItem
}

export async function setItemAvailability(id: string, is_available: boolean) {
  const { error } = await supabase.from('menu_items').update({ is_available }).eq('id', id)
  if (error) throw error
}

/** Items already used in past orders cannot be hard-deleted (order history keeps snapshots + FK); caller falls back to deactivate. */
export async function deleteMenuItem(id: string): Promise<'deleted' | 'in_use'> {
  const { error } = await supabase.from('menu_items').delete().eq('id', id)
  if (!error) return 'deleted'
  if (error.code === '23503') return 'in_use'
  throw error
}

export async function createCategory(outletId: string, name: string) {
  const { data, error } = await supabase.from('menu_categories').insert({ outlet_id: outletId, name }).select().single()
  if (error) throw error
  return data as MenuCategory
}

const MAX_IMAGE_BYTES = 2 * 1024 * 1024
export async function uploadMenuImage(outletId: string, file: File): Promise<string> {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Use a JPG, PNG or WebP image.')
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Image must be under 2 MB.')
  const path = `${outletId}/${crypto.randomUUID()}.${file.type.split('/')[1]}`
  const { error } = await supabase.storage.from('menu-images').upload(path, file, { contentType: file.type })
  if (error) throw error
  return supabase.storage.from('menu-images').getPublicUrl(path).data.publicUrl
}
