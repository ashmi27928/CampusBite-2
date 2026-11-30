import { describe, it, expect } from 'vitest'
import { menuItemSchema, outletSettingsSchema } from './vendor'
const item = { name: 'Burger', price: 90, preparation_minutes: 15, category_id: 'c1', is_available: true, is_vegetarian: true }
describe('menuItemSchema', () => {
  it('accepts valid', () => expect(menuItemSchema.safeParse(item).success).toBe(true))
  it('rejects 0 / negative price', () => { expect(menuItemSchema.safeParse({ ...item, price: 0 }).success).toBe(false); expect(menuItemSchema.safeParse({ ...item, price: -5 }).success).toBe(false) })
  it('rejects 3-decimal price', () => expect(menuItemSchema.safeParse({ ...item, price: 10.005 }).success).toBe(false))
  it('rejects 0 prep minutes', () => expect(menuItemSchema.safeParse({ ...item, preparation_minutes: 0 }).success).toBe(false))
})
describe('outletSettingsSchema', () => {
  const s = { opening_time: '09:00', closing_time: '21:00', operating_days: [1, 2], slot_interval_minutes: 15, max_orders_per_slot: 20, preparation_capacity: 30, pickup_grace_minutes: 15, is_temporarily_closed: false }
  it('accepts valid', () => expect(outletSettingsSchema.safeParse(s).success).toBe(true))
  it('rejects closing before opening', () => expect(outletSettingsSchema.safeParse({ ...s, closing_time: '08:00' }).success).toBe(false))
  it('needs at least one day', () => expect(outletSettingsSchema.safeParse({ ...s, operating_days: [] }).success).toBe(false))
})
