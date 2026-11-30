/** Pure vendor-side logic (kitchen queue + dashboard stats). No I/O so it is unit-testable. */
import { CAMPUS_TZ_OFFSET } from './scheduling'
import type { VendorOrder } from '@/types/database'

export type KitchenBuckets = { prepareNow: VendorOrder[]; upcoming: VendorOrder[]; inProgress: VendorOrder[]; ready: VendorOrder[] }

const startMs = (o: VendorOrder) => new Date(o.preparation_start_at ?? o.scheduled_pickup_at).getTime()

/** ACCEPTED orders whose prep window has opened go to "prepare now"; earlier ones wait in "upcoming". Most urgent first. */
export function classifyKitchen(orders: VendorOrder[], now: Date): KitchenBuckets {
  const by = (st: string) => orders.filter(o => o.order_status === st)
  const accepted = by('ACCEPTED').sort((a, b) => startMs(a) - startMs(b))
  return {
    prepareNow: accepted.filter(o => startMs(o) <= now.getTime()),
    upcoming: accepted.filter(o => startMs(o) > now.getTime()),
    inProgress: by('PREPARING').sort((a, b) => startMs(a) - startMs(b)),
    ready: by('READY').sort((a, b) => new Date(a.scheduled_pickup_at).getTime() - new Date(b.scheduled_pickup_at).getTime()),
  }
}

/** "in 12m", "due now", "5m late" */
export function countdown(targetIso: string, now: Date): { text: string; late: boolean } {
  const mins = Math.round((new Date(targetIso).getTime() - now.getTime()) / 60000)
  if (mins === 0) return { text: 'due now', late: false }
  if (mins < 0) return { text: `${-mins}m late`, late: true }
  return { text: mins >= 60 ? `in ${Math.floor(mins / 60)}h ${mins % 60}m` : `in ${mins}m`, late: false }
}

export const campusDate = (d: Date) => new Date(d.getTime() + 330 * 60000).toISOString().slice(0, 10)

export interface VendorStats {
  totalToday: number; upcoming: number; preparing: number; ready: number; completed: number
  revenueToday: number; popular: { name: string; qty: number }[]
}

/** Revenue counts only orders whose payment_status is PAID (mock/pending payments never count). */
export function vendorStats(orders: VendorOrder[], now: Date): VendorStats {
  const today = campusDate(now)
  const todays = orders.filter(o => campusDate(new Date(o.scheduled_pickup_at)) === today)
  const live = todays.filter(o => !['REJECTED', 'CANCELLED'].includes(o.order_status))
  const qty = new Map<string, number>()
  for (const o of live) for (const i of o.order_items) qty.set(i.item_name_snapshot, (qty.get(i.item_name_snapshot) ?? 0) + i.quantity)
  return {
    totalToday: live.length,
    upcoming: orders.filter(o => ['PLACED', 'ACCEPTED'].includes(o.order_status) && new Date(o.scheduled_pickup_at) > now).length,
    preparing: orders.filter(o => o.order_status === 'PREPARING').length,
    ready: orders.filter(o => o.order_status === 'READY').length,
    completed: todays.filter(o => o.order_status === 'COLLECTED').length,
    revenueToday: todays.filter(o => o.payment_status === 'PAID').reduce((s, o) => s + Number(o.total_amount), 0),
    popular: [...qty].map(([name, q]) => ({ name, qty: q })).sort((a, b) => b.qty - a.qty).slice(0, 5),
  }
}
export { CAMPUS_TZ_OFFSET }
