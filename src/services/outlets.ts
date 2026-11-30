import { supabase } from '@/lib/supabase'
import type { Outlet, Database } from '@/types/database'

type OutletInsert = Database['public']['Tables']['outlets']['Insert']

export async function getOutlets() {
  const { data, error } = await supabase
    .from('outlets')
    .select('*')
    .eq('is_active', true)
    .order('name')
  if (error) throw error
  return data as Outlet[]
}

export async function getOutlet(id: string) {
  const { data, error } = await supabase
    .from('outlets')
    .select('*')
    .eq('id', id)
    .single()
  if (error) throw error
  return data as Outlet
}

export async function getAllOutlets() {
  const { data, error } = await supabase
    .from('outlets')
    .select('*')
    .order('name')
  if (error) throw error
  return data as Outlet[]
}

export async function getOutletWithMenu(outletId: string) {
  const { data: outlet, error: outletError } = await supabase
    .from('outlets')
    .select('*')
    .eq('id', outletId)
    .single()
  if (outletError) throw outletError

  const { data: categories, error: catError } = await supabase
    .from('menu_categories')
    .select('*, menu_items(*)')
    .eq('outlet_id', outletId)
    .order('sort_order')
  if (catError) throw catError

  return { outlet, categories }
}

export async function getMenuItems(outletId: string) {
  const { data, error } = await supabase
    .from('menu_items')
    .select('*, menu_categories(name)')
    .eq('outlet_id', outletId)
    .order('name')
  if (error) throw error
  return data
}

export async function createOutlet(outlet: OutletInsert) {
  const { data, error } = await supabase
    .from('outlets')
    .insert(outlet)
    .select()
    .single()
  if (error) throw error
  return data
}

export async function updateOutlet(id: string, updates: Partial<OutletInsert> & { is_temporarily_closed?: boolean }) {
  const { data, error } = await supabase
    .from('outlets')
    .update(updates)
    .eq('id', id)
    .select()
    .single()
  if (error) throw error
  return data
}

export function isOutletOpen(outlet: Outlet): boolean {
  if (!outlet.is_active || outlet.is_temporarily_closed) return false
  const now = new Date()
  const day = now.getDay()
  if (!outlet.operating_days.includes(day)) return false
  const currentTime = `${now.getHours().toString().padStart(2,'0')}:${now.getMinutes().toString().padStart(2,'0')}`
  return currentTime >= outlet.opening_time && currentTime <= outlet.closing_time
}

export interface OutletWithStats extends Outlet { available_count: number; avg_prep_minutes: number | null }

/** Active outlets plus live menu stats (available item count, average preparation time). */
export async function getOutletsWithStats(): Promise<OutletWithStats[]> {
  const { data, error } = await supabase
    .from('outlets')
    .select('*, menu_items(is_available, preparation_minutes)')
    .eq('is_active', true)
    .order('name')
  if (error) throw error
  return (data as unknown as (Outlet & { menu_items: { is_available: boolean; preparation_minutes: number }[] })[]).map(({ menu_items, ...o }) => {
    const avail = menu_items.filter(m => m.is_available)
    return { ...o, available_count: avail.length, avg_prep_minutes: avail.length ? Math.round(avail.reduce((s, m) => s + m.preparation_minutes, 0) / avail.length) : null }
  })
}
