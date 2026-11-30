import { describe, it, expect } from 'vitest'
import { classifyKitchen, countdown, vendorStats } from './kitchen'
import type { VendorOrder } from '@/types/database'

const now = new Date('2026-11-10T20:00:00+05:30')
const at = (m: number) => new Date(now.getTime() + m * 60000).toISOString()
const mk = (id: string, st: string, prepMin: number, pay = 'PENDING', total = 100): VendorOrder => ({
  id, order_status: st, payment_status: pay, total_amount: total, preparation_start_at: at(prepMin), scheduled_pickup_at: at(prepMin + 20),
  student: null, order_items: [{ item_name_snapshot: 'Burger', quantity: 2 }] } as unknown as VendorOrder)

describe('classifyKitchen', () => {
  it('buckets by status and prep window, most urgent first', () => {
    const b = classifyKitchen([mk('a', 'ACCEPTED', 10), mk('b', 'ACCEPTED', -5), mk('c', 'ACCEPTED', -15), mk('d', 'PREPARING', -2), mk('e', 'READY', 0), mk('f', 'PLACED', 0)], now)
    expect(b.prepareNow.map(o => o.id)).toEqual(['c', 'b'])
    expect(b.upcoming.map(o => o.id)).toEqual(['a'])
    expect(b.inProgress.map(o => o.id)).toEqual(['d'])
    expect(b.ready.map(o => o.id)).toEqual(['e'])
  })
  it('PLACED orders are not in the kitchen until accepted', () => {
    const b = classifyKitchen([mk('f', 'PLACED', -30)], now)
    expect(Object.values(b).flat()).toHaveLength(0)
  })
})
describe('countdown', () => {
  it('future', () => expect(countdown(at(12), now)).toEqual({ text: 'in 12m', late: false }))
  it('hours', () => expect(countdown(at(135), now).text).toBe('in 2h 15m'))
  it('late', () => expect(countdown(at(-5), now)).toEqual({ text: '5m late', late: true }))
})
describe('vendorStats', () => {
  it('counts revenue only for PAID, excludes cancelled/rejected from totals', () => {
    const s = vendorStats([mk('1', 'COLLECTED', -60, 'PAID', 200), mk('2', 'COLLECTED', -50, 'PENDING', 80), mk('3', 'CANCELLED', -40, 'REFUND_PENDING', 90), mk('4', 'PREPARING', 5)], now)
    expect(s.revenueToday).toBe(200)
    expect(s.totalToday).toBe(3)
    expect(s.completed).toBe(2)
    expect(s.preparing).toBe(1)
    expect(s.popular[0]).toEqual({ name: 'Burger', qty: 6 })
  })
})
