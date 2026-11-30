import { supabase } from '@/lib/supabase'
import type { PickupSlot, Outlet } from '@/types/database'

export async function getAvailableSlots(outletId: string, date: string): Promise<PickupSlot[]> {
  const { data, error } = await supabase
    .from('pickup_slots')
    .select('*')
    .eq('outlet_id', outletId)
    .eq('date', date)
    .order('slot_start')
  if (error) throw error
  return (data || []) as PickupSlot[]
}

export async function generateSlots(outlet: Outlet, date: string): Promise<PickupSlot[]> {
  // Slots are created server-side (clients cannot insert into pickup_slots).
  const { error } = await supabase.rpc('ensure_slots', { p_outlet: outlet.id, p_date: date })
  if (error) throw error
  return getAvailableSlots(outlet.id, date)
}

export function getSlotDisplayStatus(slot: PickupSlot): 'available' | 'nearly_full' | 'full' {
  if (slot.reserved_orders >= slot.max_orders) return 'full'
  if (slot.reserved_orders >= slot.max_orders * 0.9) return 'nearly_full'
  return 'available'
}
