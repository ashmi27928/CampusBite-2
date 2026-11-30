import { describe, it, expect } from 'vitest'
import { totalPrepMinutes, slotStatus, computePrepStart, canBook, pickupWindow, simulateBookings } from './index'

const T = (s: string) => new Date(s)

describe('prep workload', () => {
  it('sums per-item duration x quantity (no universal 30 min)', () => {
    expect(totalPrepMinutes([{ preparationMinutes: 15, quantity: 2 }, { preparationMinutes: 10, quantity: 1 }, { preparationMinutes: 20, quantity: 1 }])).toBe(60)
  })
})

describe('slot status (spec example: 12/20, 18/20, 20/20, 9/20)', () => {
  it.each([[12, 'available'], [18, 'nearly_full'], [20, 'full'], [9, 'available']])('%i/20 -> %s', (n, st) => {
    expect(slotStatus({ reservedOrders: n as number, maxOrders: 20 })).toBe(st)
  })
})

describe('computePrepStart', () => {
  const pickup = T('2026-11-10T20:00:00+05:30')
  it('larger workload starts earlier', () => {
    const small = computePrepStart(pickup, 10, 30, 15, 0)
    const big = computePrepStart(pickup, 60, 30, 15, 0)
    expect(big.getTime()).toBeLessThan(small.getTime())
  })
  it('existing slot load pushes start earlier', () => {
    expect(computePrepStart(pickup, 20, 30, 15, 40).getTime()).toBeLessThan(computePrepStart(pickup, 20, 30, 15, 0).getTime())
  })
  it('never less than 1 minute lead', () => {
    expect(pickup.getTime() - computePrepStart(pickup, 0, 1000, 1, 0).getTime()).toBe(60_000)
  })
})

describe('canBook', () => {
  const now = T('2026-11-10T19:00:00+05:30'), pickup = T('2026-11-10T20:00:00+05:30')
  it('rejects past slots', () => expect(canBook({ reservedOrders: 0, maxOrders: 5, reservedPrepMinutes: 0 }, now, pickup, 10, 30)).toEqual({ ok: false, reason: 'SLOT_IN_PAST' }))
  it('rejects full slots', () => expect(canBook({ reservedOrders: 5, maxOrders: 5, reservedPrepMinutes: 0 }, pickup, now, 10, 30)).toEqual({ ok: false, reason: 'SLOT_FULL' }))
  it('rejects kitchen overload', () => expect(canBook({ reservedOrders: 2, maxOrders: 20, reservedPrepMinutes: 55 }, pickup, now, 10, 30)).toEqual({ ok: false, reason: 'KITCHEN_CAPACITY_EXCEEDED' }))
  it('always allows first order in an empty slot even if oversized', () => expect(canBook({ reservedOrders: 0, maxOrders: 20, reservedPrepMinutes: 0 }, pickup, now, 500, 30).ok).toBe(true))
})

describe('simultaneous booking of the final seat', () => {
  it('exactly one of 10 concurrent attempts wins the last seat', () => {
    const { final, results } = simulateBookings({ reservedOrders: 19, maxOrders: 20, reservedPrepMinutes: 0 }, 10, 5, 100)
    expect(results.filter(r => r.ok)).toHaveLength(1)
    expect(final.reservedOrders).toBe(20)
  })
})

describe('pickup window (early / grace)', () => {
  const p = T('2026-11-10T20:00:00+05:30')
  it('too early', () => expect(pickupWindow(p, T('2026-11-10T19:30:00+05:30'), 15)).toBe('TOO_EARLY'))
  it('within window', () => expect(pickupWindow(p, T('2026-11-10T20:10:00+05:30'), 15)).toBe('OK'))
  it('after grace', () => expect(pickupWindow(p, T('2026-11-10T20:16:00+05:30'), 15)).toBe('EXPIRED'))
})

import { visibleSlots, upcomingDates, slotInstant } from './index'
describe('visibleSlots / upcomingDates', () => {
  const now = new Date('2026-11-10T20:00:00+05:30')
  const mk = (t: string, r = 0) => ({ date: '2026-11-10', slot_start: t, reserved_orders: r, max_orders: 20 })
  it('hides past and too-soon slots, keeps full ones, sorts', () => {
    const out = visibleSlots([mk('21:00:00'), mk('19:45:00'), mk('20:03:00'), mk('20:15:00', 20)], now)
    expect(out.map(s => s.slot_start)).toEqual(['20:15:00', '21:00:00'])
  })
  it('slotInstant is IST', () => expect(slotInstant('2026-11-10', '20:00:00').toISOString()).toBe('2026-11-10T14:30:00.000Z'))
  it('upcomingDates uses campus date near midnight UTC', () => {
    expect(upcomingDates(new Date('2026-11-10T20:00:00Z'), 2)).toEqual(['2026-11-11', '2026-11-12'])
  })
})
