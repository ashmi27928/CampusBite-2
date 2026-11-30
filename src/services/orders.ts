import { supabase } from '@/lib/supabase'
import { friendlyError } from '@/lib/errors'
import type { Order, OrderWithDetails, Cart, PaymentMethod, OrderStatus } from '@/types/database'

export interface CreateOrderInput {
  cart: Cart
  pickupSlotId: string
  paymentMethod: PaymentMethod
  specialInstructions?: string
  idempotencyKey: string
}

export async function createOrder(input: CreateOrderInput) {
  // Only ids + quantities are sent; prices, totals and capacity are recomputed server-side.
  const { data, error } = await supabase.functions.invoke('create-order', {
    body: {
      outlet_id: input.cart.outletId,
      items: input.cart.items.map(i => ({ menu_item_id: i.menuItem.id, quantity: i.quantity })),
      pickup_slot_id: input.pickupSlotId,
      payment_method: input.paymentMethod,
      special_instructions: input.specialInstructions,
      idempotency_key: input.idempotencyKey,
    },
  })
  if (error) throw await friendlyError(error)
  return data as { order: Order; razorpay?: { key_id: string; razorpay_order_id: string; amount: number; mock: boolean } }
}

export async function getStudentOrders(studentId: string) {
  const { data, error } = await supabase
    .from('orders')
    .select(`
      *,
      outlet:outlets(*),
      order_items(*, menu_item:menu_items(*)),
      pickup_slot:pickup_slots(*)
    `)
    .eq('student_id', studentId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data as unknown as OrderWithDetails[]
}

export async function getOrder(orderId: string) {
  const { data, error } = await supabase
    .from('orders')
    .select(`
      *,
      outlet:outlets(*),
      order_items(*, menu_item:menu_items(*)),
      pickup_slot:pickup_slots(*)
    `)
    .eq('id', orderId)
    .single()
  if (error) throw error
  return data as unknown as OrderWithDetails
}

export async function getVendorOrders(outletId: string) {
  const { data, error } = await supabase
    .from('orders')
    .select(`
      *,
      student:profiles!student_id(full_name, student_id, email),
      order_items(*, menu_item:menu_items(*)),
      pickup_slot:pickup_slots(*)
    `)
    .eq('outlet_id', outletId)
    .order('created_at', { ascending: false })
  if (error) throw error
  return data
}

export async function updateOrderStatus(orderId: string, status: OrderStatus, reason?: string) {
  // Validated state machine + vendor authorization enforced in the DB function.
  const { data, error } = await supabase.rpc('transition_order', { p_order: orderId, p_to: status, p_reason: reason ?? null })
  if (error) throw await friendlyError(error)
  return data
}

export async function cancelOrder(orderId: string): Promise<void> {
  const { error } = await supabase.rpc('cancel_order', { p_order: orderId })
  if (error) throw await friendlyError(error)
}

export async function verifyPickup(outletId: string, token: string) {
  const { data, error } = await supabase.functions.invoke('verify-pickup', { body: { outlet_id: outletId, token } })
  if (error) throw await friendlyError(error)
  return data
}

export async function getAllOrders(filters?: { outletId?: string; status?: OrderStatus; date?: string }) {
  let query = supabase
    .from('orders')
    .select(`
      *,
      outlet:outlets(name),
      student:profiles!student_id(full_name, email),
      order_items(item_name_snapshot, quantity, total_price)
    `)
    .order('created_at', { ascending: false })

  if (filters?.outletId) query = query.eq('outlet_id', filters.outletId)
  if (filters?.status) query = query.eq('order_status', filters.status)
  if (filters?.date) query = query.gte('created_at', filters.date)

  const { data, error } = await query
  if (error) throw error
  return data
}

export interface PaymentConfirmation { razorpay_order_id: string; razorpay_payment_id?: string; razorpay_signature?: string; mock_confirm?: boolean }

/** The browser's "payment succeeded" is never trusted: the server verifies the signature (or records a mock). */
export async function verifyPayment(orderId: string, c: PaymentConfirmation) {
  const { data, error } = await supabase.functions.invoke('verify-payment', { body: { order_id: orderId, ...c } })
  if (error) throw await friendlyError(error)
  return data as { status: 'PAID' | 'MOCK_CONFIRMED'; duplicate?: boolean; note?: string }
}

/** Re-opens payment for an unpaid ONLINE order (same Razorpay order, server-priced amount). */
export async function resumePayment(orderId: string) {
  const { data, error } = await supabase.functions.invoke('resume-payment', { body: { order_id: orderId } })
  if (error) throw await friendlyError(error)
  return (data as { razorpay: { key_id: string; razorpay_order_id: string; amount: number; mock: boolean } }).razorpay
}

export async function getPickupToken(orderId: string): Promise<string> {
  const { data, error } = await supabase.functions.invoke('get-pickup-token', { body: { order_id: orderId } })
  if (error) throw await friendlyError(error)
  return (data as { token: string }).token
}

/** Current price/availability for previously ordered items ("Order again" must not reuse old prices). */
export async function getCurrentMenuItems(ids: string[]) {
  const { data, error } = await supabase.from('menu_items').select('*').in('id', ids)
  if (error) throw error
  return data as import('@/types/database').MenuItem[]
}
