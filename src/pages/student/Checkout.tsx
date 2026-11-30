import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import * as Dialog from '@radix-ui/react-dialog'
import { AlertTriangle, Banknote, CreditCard } from 'lucide-react'
import { useCart } from '@/contexts/CartContext'
import { useAuth } from '@/contexts/AuthContext'
import { useOutlet } from '@/hooks/useOutlets'
import { SlotPicker } from '@/components/student/SlotPicker'
import { Button } from '@/components/ui/button'
import { EmptyState } from '@/components/common/States'
import { createOrder, verifyPayment } from '@/services/orders'
import { openRazorpay } from '@/lib/razorpay'
import { isOutletOpen } from '@/services/outlets'
import { formatCurrency } from '@/lib/utils'
import { totalPrepMinutes } from '@/lib/scheduling'
import type { PaymentMethod } from '@/types/database'

/** One idempotency key per distinct (cart, slot, method). A double-click or refresh re-sends the same key and gets the same order. */
function idempotencyKey(sig: string): string {
  try {
    const saved = JSON.parse(sessionStorage.getItem('cb_idem') ?? 'null')
    if (saved?.sig === sig) return saved.key
    const key = crypto.randomUUID()
    sessionStorage.setItem('cb_idem', JSON.stringify({ sig, key }))
    return key
  } catch { return crypto.randomUUID() }
}

export default function Checkout() {
  const { cart, clearCart, subtotal } = useCart()
  const { user, profile } = useAuth()
  const nav = useNavigate()
  const { data: outlet } = useOutlet(cart?.outletId ?? '')
  const [slot, setSlot] = useState<{ id: string; at: Date } | null>(null)
  const [method, setMethod] = useState<PaymentMethod>('PAY_AT_PICKUP')
  const [notes, setNotes] = useState('')
  const [busy, setBusy] = useState(false)
  const [mock, setMock] = useState<{ orderId: string; providerOrderId: string } | null>(null)

  const prep = useMemo(() => cart ? totalPrepMinutes(cart.items.map(i => ({ preparationMinutes: i.menuItem.preparation_minutes, quantity: i.quantity }))) : 0, [cart])

  if (!cart) return <div className="mx-auto max-w-xl p-4"><EmptyState title="Nothing to check out" action={<Button asChild size="sm"><Link to="/outlets">Browse outlets</Link></Button>} /></div>
  const open = outlet ? isOutletOpen(outlet) : true

  async function place() {
    if (!cart || !slot) return
    setBusy(true)
    try {
      const sig = JSON.stringify([cart.outletId, cart.items.map(i => [i.menuItem.id, i.quantity]), slot.id, method])
      const { order, razorpay } = await createOrder({ cart, pickupSlotId: slot.id, paymentMethod: method, specialInstructions: notes || undefined, idempotencyKey: idempotencyKey(sig) })
      if (method === 'ONLINE' && razorpay) {
        if (razorpay.mock) { setMock({ orderId: order.id, providerOrderId: razorpay.razorpay_order_id }); return }
        const r = await openRazorpay({ keyId: razorpay.key_id, orderId: razorpay.razorpay_order_id, amountPaise: razorpay.amount, name: profile?.full_name ?? '', email: user?.email })
        if (r) {
          try { await verifyPayment(order.id, r); toast.success('Payment confirmed') }
          catch (e) { toast.error((e as { message: string }).message) }
        } else toast('Payment not completed. Your order is saved with payment pending.', { icon: '⚠️' })
      }
      clearCart(); nav(`/student/orders/${order.id}`, { replace: true })
    } catch (e) {
      toast.error((e as { message?: string }).message ?? 'Could not place order')
    } finally { setBusy(false) }
  }

  async function confirmMock() {
    if (!mock) return
    try {
      await verifyPayment(mock.orderId, { razorpay_order_id: mock.providerOrderId, mock_confirm: true })
      toast('Mock payment recorded. No money was charged.', { icon: 'ℹ️' })
    } catch (e) { toast.error((e as { message: string }).message) }
    setMock(null); clearCart(); nav(`/student/orders/${mock.orderId}`, { replace: true })
  }

  const canPlace = !!slot && open && !busy
  return (
    <div className="mx-auto grid max-w-5xl gap-6 p-4 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <h1 className="font-display text-2xl font-bold">Checkout</h1>
        {!open && <p role="alert" className="flex gap-2 rounded-lg bg-error/10 p-3 text-sm text-error"><AlertTriangle className="h-4 w-4 shrink-0" />{outlet?.name} isn't accepting orders right now.</p>}
        <section aria-labelledby="pk"><h2 id="pk" className="mb-3 font-display text-lg font-semibold">1. Pickup time</h2>
          {outlet && <SlotPicker outlet={outlet} value={slot?.id ?? null} onChange={(id, at) => setSlot({ id, at })} />}</section>
        <section aria-labelledby="pm"><h2 id="pm" className="mb-3 font-display text-lg font-semibold">2. Payment</h2>
          <div role="radiogroup" className="grid gap-3 sm:grid-cols-2">
            {([['PAY_AT_PICKUP', 'Pay at pickup', 'Pay at the counter when you collect.', Banknote], ['ONLINE', 'Pay online', 'Secure payment via Razorpay.', CreditCard]] as const).map(([v, t, d, Icon]) => (
              <button key={v} role="radio" aria-checked={method === v} onClick={() => setMethod(v)}
                className={`flex gap-3 rounded-xl border p-4 text-left ${method === v ? 'border-primary ring-2 ring-primary/30' : 'border-border bg-white hover:bg-cream'}`}>
                <Icon className="mt-0.5 h-5 w-5 text-primary" /><div><div className="font-semibold">{t}</div><div className="text-sm text-brown">{d}</div></div>
              </button>))}
          </div></section>
        <section><h2 className="mb-2 font-display text-lg font-semibold">3. Notes (optional)</h2>
          <textarea value={notes} onChange={e => setNotes(e.target.value)} maxLength={200} rows={2} placeholder="e.g. less spicy" className="w-full rounded-lg border border-border bg-white p-3 text-sm outline-none focus:border-primary" /></section>
      </div>

      <aside className="h-fit space-y-3 rounded-xl border border-border bg-white p-4 lg:sticky lg:top-20">
        <h2 className="font-display font-semibold">{cart.outletName}</h2>
        <ul className="space-y-1 text-sm">{cart.items.map(i => <li key={i.menuItem.id} className="flex justify-between"><span>{i.quantity} × {i.menuItem.name}</span><span>{formatCurrency(i.menuItem.price * i.quantity)}</span></li>)}</ul>
        <hr className="border-border" />
        <div className="flex justify-between text-sm"><span>Subtotal</span><span>{formatCurrency(subtotal)}</span></div>
        <p className="text-xs text-brown">Final total (incl. any platform fee) is calculated by the server.</p>
        <div className="text-sm"><span className="text-brown">Pickup: </span>{slot ? format(slot.at, 'EEE d MMM, h:mm a') : 'Choose a slot'}</div>
        <div className="text-sm"><span className="text-brown">Prep workload: </span>~{prep} min of kitchen time</div>
        {method === 'PAY_AT_PICKUP' && <p className="rounded-lg bg-cream p-2 text-xs">Payment due at collection.</p>}
        <Button className="w-full" size="lg" disabled={!canPlace} onClick={place}>{busy ? 'Placing order…' : method === 'ONLINE' ? 'Place order & pay' : 'Place order'}</Button>
      </aside>

      <Dialog.Root open={!!mock}>
        <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-charcoal/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6">
            <span className="rounded bg-amber-100 px-2 py-0.5 text-xs font-bold text-amber-800">MOCK PAYMENT · DEVELOPMENT ONLY</span>
            <Dialog.Title className="mt-3 font-display text-lg font-bold">Simulated online payment</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-brown">The server is in mock payment mode. No money will be charged and the order will stay marked <b>payment pending</b>.</Dialog.Description>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={() => { const id = mock!.orderId; setMock(null); clearCart(); nav(`/student/orders/${id}`, { replace: true }) }}>Skip</Button>
              <Button onClick={confirmMock}>Simulate payment</Button>
            </div>
          </Dialog.Content></Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
