/**
 * Deterministic scheduling engine (pure functions, no I/O).
 * Mirrors the SQL in supabase/migrations/002_functions.sql so the logic is
 * unit-testable. The database remains the source of truth for booking;
 * this module is for UI previews and for future replacement by smarter planners.
 */
export interface PrepLine { preparationMinutes: number; quantity: number }

export interface SlotState { reservedOrders: number; maxOrders: number; reservedPrepMinutes: number }

export type SlotStatus = 'available' | 'nearly_full' | 'full'

export const NEARLY_FULL_RATIO = 0.9

export function totalPrepMinutes(lines: PrepLine[]): number {
  return lines.reduce((sum, l) => sum + l.preparationMinutes * l.quantity, 0)
}

export function slotStatus(s: Pick<SlotState, 'reservedOrders' | 'maxOrders'>): SlotStatus {
  if (s.reservedOrders >= s.maxOrders) return 'full'
  if (s.reservedOrders >= s.maxOrders * NEARLY_FULL_RATIO) return 'nearly_full'
  return 'available'
}

/** Kitchen start time = pickup - ceil((workload + slotLoad) / capacity * slotInterval), min 1 minute. */
export function computePrepStart(
  pickup: Date, totalPrep: number, capacity: number, slotIntervalMin: number, slotPrepLoad: number,
): Date {
  const lead = Math.max(1, Math.ceil(((totalPrep + slotPrepLoad) / Math.max(capacity, 1)) * slotIntervalMin))
  return new Date(pickup.getTime() - lead * 60_000)
}

export type BookingCheck = { ok: true } | { ok: false; reason: 'SLOT_IN_PAST' | 'SLOT_FULL' | 'KITCHEN_CAPACITY_EXCEEDED' }

/** Same rules as create_order_atomic. Kitchen limit = capacity * 2 (unless the slot is empty). */
export function canBook(
  slot: SlotState, pickup: Date, now: Date, orderPrep: number, kitchenCapacity: number,
): BookingCheck {
  if (pickup <= now) return { ok: false, reason: 'SLOT_IN_PAST' }
  if (slot.reservedOrders >= slot.maxOrders) return { ok: false, reason: 'SLOT_FULL' }
  if (slot.reservedPrepMinutes + orderPrep > kitchenCapacity * 2 && slot.reservedOrders > 0)
    return { ok: false, reason: 'KITCHEN_CAPACITY_EXCEEDED' }
  return { ok: true }
}

/** Pickup window: early arrival allowed from `earlyMin` before slot start until `graceMin` after it. */
export type PickupWindow = 'TOO_EARLY' | 'OK' | 'EXPIRED'
export function pickupWindow(pickup: Date, now: Date, graceMin: number, earlyMin = 10): PickupWindow {
  const t = now.getTime(), p = pickup.getTime()
  if (t < p - earlyMin * 60_000) return 'TOO_EARLY'
  if (t > p + graceMin * 60_000) return 'EXPIRED'
  return 'OK'
}

/** Simulates the row-locked slot: sequential application of N concurrent attempts. */
export function simulateBookings(slot: SlotState, attempts: number, prepPerOrder: number, cap: number) {
  const s = { ...slot }, results: BookingCheck[] = []
  const pickup = new Date(Date.now() + 3_600_000), now = new Date()
  for (let i = 0; i < attempts; i++) {
    const r = canBook(s, pickup, now, prepPerOrder, cap)
    if (r.ok) { s.reservedOrders++; s.reservedPrepMinutes += prepPerOrder }
    results.push(r)
  }
  return { final: s, results }
}

/** Outlet times are stored as campus-local wall-clock (Asia/Kolkata, matching the SQL functions). */
export const CAMPUS_TZ_OFFSET = '+05:30'

export function slotInstant(date: string, slotStart: string): Date {
  return new Date(`${date}T${slotStart.slice(0, 5)}:00${CAMPUS_TZ_OFFSET}`)
}

export interface SlotLike { date: string; slot_start: string; reserved_orders: number; max_orders: number }

/** Slots a student may see: strictly in the future (with lead time), sorted by start. Full slots are kept (shown disabled). */
export function visibleSlots<T extends SlotLike>(slots: T[], now: Date, leadMinutes = 5): T[] {
  const min = now.getTime() + leadMinutes * 60_000
  return slots.filter(s => slotInstant(s.date, s.slot_start).getTime() >= min)
    .sort((a, b) => slotInstant(a.date, a.slot_start).getTime() - slotInstant(b.date, b.slot_start).getTime())
}

/** Next `days` calendar dates (YYYY-MM-DD) in campus time starting today. */
export function upcomingDates(now: Date, days = 4): string[] {
  const ist = new Date(now.getTime() + 330 * 60_000)
  return Array.from({ length: days }, (_, i) => new Date(ist.getTime() + i * 86_400_000).toISOString().slice(0, 10))
}
