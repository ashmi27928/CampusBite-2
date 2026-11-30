import { supabase } from '@/lib/supabase'
import type { Feedback, MenuItem, PopularItem } from '@/types/database'

export async function getPopularItems(limit = 6): Promise<PopularItem[]> {
  const { data, error } = await supabase.rpc('popular_items', { p_limit: limit })
  if (error) throw error
  return data
}

export interface FoodHit extends MenuItem { outlet: { id: string; name: string; is_active: boolean } }
export async function searchFood(term: string): Promise<FoodHit[]> {
  const t = term.trim().replace(/[%,]/g, ' ')
  if (t.length < 2) return []
  const { data, error } = await supabase.from('menu_items').select('*, outlet:outlets!inner(id, name, is_active)')
    .ilike('name', `%${t}%`).eq('outlet.is_active', true).limit(12)
  if (error) throw error
  return data as unknown as FoodHit[]
}

export async function getCategories(): Promise<string[]> {
  const { data, error } = await supabase.from('menu_categories').select('name, outlet:outlets!inner(is_active)').eq('outlet.is_active', true)
  if (error) throw error
  return [...new Set((data as { name: string }[]).map(c => c.name))].sort()
}

export async function getFeedback(orderId: string): Promise<Feedback | null> {
  const { data, error } = await supabase.from('feedback').select('*').eq('order_id', orderId).maybeSingle()
  if (error) throw error
  return data
}

export async function submitFeedback(f: { order_id: string; student_id: string; outlet_id: string; rating: number; comment?: string }) {
  const { error } = await supabase.from('feedback').insert({ ...f, comment: f.comment?.trim() || null })
  if (error) throw error // RLS: only the student's own COLLECTED order; unique(order_id) blocks duplicates
}

export async function updateOwnName(userId: string, full_name: string) {
  const { error } = await supabase.from('profiles').update({ full_name }).eq('id', userId)
  if (error) throw error
}

export async function getOutletFeedback(outletId?: string) {
  let q = supabase.from('feedback').select('*, student:profiles!student_id(full_name), outlet:outlets(name)').order('created_at', { ascending: false }).limit(200)
  if (outletId) q = q.eq('outlet_id', outletId)
  const { data, error } = await q
  if (error) throw error
  return data as unknown as (Feedback & { student: { full_name: string } | null; outlet: { name: string } | null })[]
}
