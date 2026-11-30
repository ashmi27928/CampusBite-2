import { describe, it, expect } from 'vitest'
import { adminTotals, dailyVolume, revenueByOutlet, popularOutlets, popularItems, peakPickupHours, completionRate, type AOrder } from './analytics'

const now = new Date('2026-11-10T20:00:00+05:30')
const o = (p: Partial<AOrder> = {}): AOrder => ({ outlet_id: 'o1', outlet: { name: 'Night Canteen' }, order_status: 'COLLECTED', payment_status: 'PAID', total_amount: '100.00',
  scheduled_pickup_at: '2026-11-10T20:10:00+05:30', created_at: '2026-11-10T19:00:00+05:30', order_items: [{ item_name_snapshot: 'Burger', quantity: 2 }], ...p })

describe('adminTotals', () => {
  it('revenue only from PAID; numeric strings handled (no float drift)', () => {
    const t = adminTotals([o({ total_amount: '0.10' }), o({ total_amount: '0.20' }), o({ payment_status: 'PENDING', total_amount: '999' })], now)
    expect(Math.round(t.revenue * 100)).toBe(30)
    expect(t.todayOrders).toBe(3)
  })
})
describe('dailyVolume', () => {
  it('zero-fills and orders oldest first', () => {
    const v = dailyVolume([o(), o(), o({ created_at: '2026-11-08T10:00:00+05:30' })], 4, now)
    expect(v.map(d => d.date)).toEqual(['2026-11-07', '2026-11-08', '2026-11-09', '2026-11-10'])
    expect(v.map(d => d.orders)).toEqual([0, 1, 0, 2])
  })
})
describe('rankings', () => {
  it('revenue by outlet sorted', () => {
    expect(revenueByOutlet([o({ outlet: { name: 'T Cafe' }, total_amount: 50 }), o({ total_amount: 200 })]).map(r => r.name)).toEqual(['Night Canteen', 'T Cafe'])
  })
  it('cancelled/rejected excluded from popularity', () => {
    expect(popularOutlets([o(), o({ order_status: 'CANCELLED' })])).toEqual([{ name: 'Night Canteen', orders: 1 }])
    expect(popularItems([o(), o({ order_status: 'REJECTED' })])).toEqual([{ name: 'Burger', qty: 2 }])
  })
})
describe('peakPickupHours', () => {
  it('uses campus hour and trims empty ends', () => {
    const p = peakPickupHours([o(), o({ scheduled_pickup_at: '2026-11-10T22:30:00+05:30' })])
    expect(p[0].hour).toBe(20); expect(p[p.length - 1].hour).toBe(22); expect(p.find(x => x.hour === 21)?.orders).toBe(0)
  })
  it('empty when no orders', () => expect(peakPickupHours([])).toEqual([]))
})
describe('completionRate', () => {
  it('ignores in-flight orders', () => expect(completionRate([o(), o({ order_status: 'CANCELLED' }), o({ order_status: 'PREPARING' })])).toBe(0.5))
  it('null when nothing finished', () => expect(completionRate([o({ order_status: 'PLACED' })])).toBeNull())
})
