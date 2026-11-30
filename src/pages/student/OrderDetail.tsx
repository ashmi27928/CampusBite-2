import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import QRCode from 'qrcode'
import { useOrder } from '@/hooks/useOrders'
import { cancelOrder, getPickupToken, resumePayment, verifyPayment } from '@/services/orders'
import { openRazorpay } from '@/lib/razorpay'
import { useAuth } from '@/contexts/AuthContext'
import { FeedbackForm } from '@/components/student/FeedbackForm'
import { OrderStatusTracker } from '@/components/student/OrderStatusTracker'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/common/States'
import { formatCurrency, getPaymentStatusColor } from '@/lib/utils'

const QR_STATES = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY']

function PickupQR({ orderId }: { orderId: string }) {
  const { data, error, isLoading } = useQuery({
    queryKey: ['pickup-qr', orderId],
    queryFn: async () => QRCode.toDataURL(await getPickupToken(orderId), { width: 240, margin: 1 }), // payload = opaque token only
    retry: false,
  })
  if (isLoading) return <Skeleton className="mx-auto h-60 w-60" />
  if (error) return <p className="text-center text-sm text-brown">{(error as { message?: string }).message ?? 'QR unavailable'}</p>
  return <img src={data} alt="Pickup QR code" className="mx-auto h-60 w-60 rounded-lg border border-border" />
}

export default function OrderDetail() {
  const { orderId = '' } = useParams()
  const { data: o, isLoading, isError, refetch } = useOrder(orderId)
  const qc = useQueryClient()
  const [confirming, setConfirming] = useState(false)
  const [paying, setPaying] = useState(false)
  const { user, profile } = useAuth()

  if (isLoading) return <div className="mx-auto max-w-2xl space-y-3 p-4"><Skeleton className="h-24" /><Skeleton className="h-64" /></div>
  if (isError || !o) return <div className="mx-auto max-w-xl p-4"><ErrorState message="Order not found." onRetry={() => refetch()} /></div>

  async function doCancel() {
    try { await cancelOrder(orderId); toast.success('Order cancelled'); qc.invalidateQueries({ queryKey: ['order', orderId] }) }
    catch (e) { toast.error((e as { message?: string }).message ?? 'Could not cancel') }
    setConfirming(false)
  }
  async function payNow() {
    setPaying(true)
    try {
      const rz = await resumePayment(orderId)
      if (rz.mock) await verifyPayment(orderId, { razorpay_order_id: rz.razorpay_order_id, mock_confirm: true })
      else {
        const r = await openRazorpay({ keyId: rz.key_id, orderId: rz.razorpay_order_id, amountPaise: rz.amount, name: profile?.full_name ?? '', email: user?.email })
        if (!r) { toast('Payment not completed.', { icon: '⚠️' }); return }
        await verifyPayment(orderId, r)
        toast.success('Payment confirmed')
      }
      qc.invalidateQueries({ queryKey: ['order', orderId] }); qc.invalidateQueries({ queryKey: ['pickup-qr', orderId] })
    } catch (e) { toast.error((e as { message?: string }).message ?? 'Payment failed') }
    finally { setPaying(false) }
  }
  const canCancel = ['PLACED', 'ACCEPTED'].includes(o.order_status)
  const unpaidOnline = o.payment_method === 'ONLINE' && o.payment_status === 'PENDING'

  return (
    <div className="mx-auto max-w-2xl space-y-5 p-4">
      <div><p className="text-sm text-brown">Order</p><h1 className="font-display text-2xl font-bold">{o.order_number}</h1>
        <p className="text-sm text-brown">{o.outlet?.name} · {o.outlet?.location}</p></div>
      <div className="rounded-xl border border-border bg-white p-4"><OrderStatusTracker status={o.order_status} />
        {o.order_status === 'REJECTED' && o.rejection_reason && <p className="mt-3 text-sm">Reason: {o.rejection_reason}</p>}</div>

      <div className="grid gap-3 rounded-xl border border-border bg-white p-4 text-sm sm:grid-cols-2">
        <div><span className="text-brown">Pickup</span><p className="font-semibold">{format(new Date(o.scheduled_pickup_at), 'EEE d MMM, h:mm a')}</p></div>
        {o.preparation_start_at && <div><span className="text-brown">Kitchen starts about</span><p className="font-semibold">{format(new Date(o.preparation_start_at), 'h:mm a')}</p></div>}
        <div><span className="text-brown">Payment</span><p><span className={`rounded-full px-2 py-0.5 text-xs font-medium ${getPaymentStatusColor(o.payment_status)}`}>{o.payment_status.replace('_', ' ')}</span>
          <span className="ml-2 text-brown">{o.payment_method === 'PAY_AT_PICKUP' ? 'Pay at pickup' : 'Online'}</span></p></div>
        <div><span className="text-brown">Total</span><p className="font-semibold">{formatCurrency(o.total_amount)}</p></div>
      </div>
      {o.payment_method === 'PAY_AT_PICKUP' && o.payment_status === 'PENDING' && o.order_status !== 'CANCELLED' && o.order_status !== 'REJECTED' &&
        <p className="rounded-lg bg-cream p-3 text-sm">Payment of <b>{formatCurrency(o.total_amount)}</b> is due when you collect.</p>}
      {unpaidOnline && ['PLACED', 'ACCEPTED'].includes(o.order_status) && <p className="rounded-lg bg-amber-50 p-3 text-sm">Online payment hasn't been confirmed yet, so no QR code has been issued. Unpaid online orders are released automatically after 15 minutes.</p>}
      {unpaidOnline && ['PLACED', 'ACCEPTED'].includes(o.order_status) && <Button className="w-full" disabled={paying} onClick={payNow}>{paying ? 'Opening payment…' : `Pay ${formatCurrency(o.total_amount)} now`}</Button>}
      {o.payment_status === 'REFUND_PENDING' && <p className="rounded-lg bg-cream p-3 text-sm">A refund for this order is pending.</p>}

      <ul className="divide-y divide-border rounded-xl border border-border bg-white">
        {o.order_items.map(i => <li key={i.id} className="flex justify-between p-3 text-sm"><span>{i.quantity} × {i.item_name_snapshot}</span><span>{formatCurrency(i.total_price)}</span></li>)}
      </ul>

      {QR_STATES.includes(o.order_status) && (
        <div className="rounded-xl border border-border bg-white p-4 text-center"><h2 className="mb-3 font-display font-semibold">Show this at the counter</h2><PickupQR orderId={o.id} />
          <p className="mt-2 text-xs text-brown">Collect during your slot. Late pickups may expire after the grace period.</p></div>
      )}
      {canCancel && (confirming
        ? <div className="flex items-center justify-between gap-2 rounded-lg border border-error/30 p-3"><span className="text-sm">Cancel this order?</span><div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setConfirming(false)}>Keep</Button><Button size="sm" variant="danger" onClick={doCancel}>Yes, cancel</Button></div></div>
        : <Button variant="secondary" className="w-full" onClick={() => setConfirming(true)}>Cancel order</Button>)}
      {o.order_status === 'COLLECTED' && <FeedbackForm orderId={o.id} outletId={o.outlet_id} />}
      <Link to="/student/orders" className="block text-center text-sm text-primary">All my orders</Link>
    </div>
  )
}
