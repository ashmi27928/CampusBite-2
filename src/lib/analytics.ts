/** Pure aggregation for admin dashboards. Inputs are order rows; nothing here touches the network. */
import { campusDate } from './kitchen'

export interface AOrder {
  outlet_id: string; outlet?: { name: string } | null
  order_status: string; payment_status: string; total_amount: number | string
  scheduled_pickup_at: string; created_at: string
  order_items?: { item_name_snapshot: string; quantity: number }[]
}
const num = (v: number | string) => Number(v)
const live = (o: AOrder) => !['REJECTED', 'CANCELLED'].includes(o.order_status)
const hourIST = (iso: string) => Number(new Date(new Date(iso).getTime() + 330 * 60000).toISOString().slice(11, 13))

export function adminTotals(orders: AOrder[], now: Date) {
  const today = campusDate(now)
  return {
    totalOrders: orders.length,
    todayOrders: orders.filter(o => campusDate(new Date(o.created_at)) === today).length,
    completed: orders.filter(o => o.order_status === 'COLLECTED').length,
    revenue: orders.filter(o => o.payment_status === 'PAID').reduce((s, o) => s + num(o.total_amount), 0),
  }
}

/** Orders placed per campus day for the last `days` days (zero-filled, oldest first). */
export function dailyVolume(orders: AOrder[], days: number, now: Date) {
  const out: { date: string; orders: number }[] = []
  for (let i = days - 1; i >= 0; i--) out.push({ date: campusDate(new Date(now.getTime() - i * 86_400_000)), orders: 0 })
  const idx = new Map(out.map((d, i) => [d.date, i]))
  for (const o of orders) { const i = idx.get(campusDate(new Date(o.created_at))); if (i !== undefined) out[i].orders++ }
  return out
}

export function revenueByOutlet(orders: AOrder[]) {
  const m = new Map<string, number>()
  for (const o of orders) if (o.payment_status === 'PAID') { const n = o.outlet?.name ?? o.outlet_id; m.set(n, (m.get(n) ?? 0) + num(o.total_amount)) }
  return [...m].map(([name, revenue]) => ({ name, revenue })).sort((a, b) => b.revenue - a.revenue)
}

export function popularOutlets(orders: AOrder[]) {
  const m = new Map<string, number>()
  for (const o of orders.filter(live)) { const n = o.outlet?.name ?? o.outlet_id; m.set(n, (m.get(n) ?? 0) + 1) }
  return [...m].map(([name, orders]) => ({ name, orders })).sort((a, b) => b.orders - a.orders)
}

export function popularItems(orders: AOrder[], limit = 8) {
  const m = new Map<string, number>()
  for (const o of orders.filter(live)) for (const i of o.order_items ?? []) m.set(i.item_name_snapshot, (m.get(i.item_name_snapshot) ?? 0) + i.quantity)
  return [...m].map(([name, qty]) => ({ name, qty })).sort((a, b) => b.qty - a.qty).slice(0, limit)
}

/** Orders by scheduled pickup hour (campus time), only hours with activity span returned in 0-23 order. */
export function peakPickupHours(orders: AOrder[]) {
  const h = Array.from({ length: 24 }, (_, i) => ({ hour: i, label: `${String(i).padStart(2, '0')}:00`, orders: 0 }))
  for (const o of orders.filter(live)) h[hourIST(o.scheduled_pickup_at)].orders++
  const active = h.filter(x => x.orders > 0)
  if (!active.length) return []
  return h.slice(active[0].hour, active[active.length - 1].hour + 1)
}

/** Share of finished orders that were collected. In-flight orders are excluded so the rate isn't dragged down by today's open orders. */
export function completionRate(orders: AOrder[]) {
  const finished = orders.filter(o => ['COLLECTED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'UNCOLLECTED'].includes(o.order_status))
  if (!finished.length) return null
  return finished.filter(o => o.order_status === 'COLLECTED').length / finished.length
}
