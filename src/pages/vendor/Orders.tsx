import { useState } from 'react'
import { useOutletContext } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import * as Dialog from '@radix-ui/react-dialog'
import { format } from 'date-fns'
import type { VendorCtx } from '@/components/layout/VendorLayout'
import { useOutletOrders } from '@/hooks/useVendor'
import { OrderCard } from '@/components/vendor/OrderCard'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'
import { updateOrderStatus } from '@/services/orders'
import type { VendorOrder } from '@/types/database'

export default function VendorOrders() {
  const { outlet } = useOutletContext<VendorCtx>()
  const { data, isLoading, isError, refetch } = useOutletOrders(outlet.id)
  const qc = useQueryClient()
  const [rejecting, setRejecting] = useState<VendorOrder | null>(null)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState<string | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['vendor-orders', outlet.id] })

  async function act(o: VendorOrder, to: 'ACCEPTED' | 'REJECTED', why?: string) {
    setBusy(o.id)
    try { await updateOrderStatus(o.id, to, why); toast.success(to === 'ACCEPTED' ? 'Order accepted' : 'Order rejected'); await refresh() }
    catch (e) { toast.error((e as { message?: string }).message ?? 'Failed') }
    finally { setBusy(null); setRejecting(null); setReason('') }
  }

  const incoming = (data ?? []).filter(o => o.order_status === 'PLACED')
  const upcoming = (data ?? []).filter(o => o.order_status === 'ACCEPTED' && new Date(o.scheduled_pickup_at) > new Date())
  return (
    <div className="space-y-8">
      <h1 className="font-display text-2xl font-bold">Orders</h1>
      {isLoading ? <Skeleton className="h-40" /> : isError ? <ErrorState onRetry={() => refetch()} /> : <>
        <section><h2 className="mb-3 font-display text-lg font-semibold">Incoming ({incoming.length})</h2>
          {incoming.length === 0 ? <EmptyState title="No new orders" hint="New orders appear here instantly." /> :
            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">{incoming.map(o => (
              <OrderCard key={o.id} o={o} extra={o.payment_method === 'ONLINE' && o.payment_status === 'PENDING' ? <span className="rounded bg-amber-100 px-2 py-0.5 text-xs text-amber-800">awaiting payment</span> : null}>
                <Button size="sm" disabled={busy === o.id} onClick={() => act(o, 'ACCEPTED')}>Accept</Button>
                <Button size="sm" variant="secondary" disabled={busy === o.id} onClick={() => setRejecting(o)}>Reject</Button>
              </OrderCard>))}</div>}</section>
        <section><h2 className="mb-3 font-display text-lg font-semibold">Upcoming scheduled ({upcoming.length})</h2>
          {upcoming.length === 0 ? <p className="text-sm text-brown">Nothing scheduled.</p> :
            <div className="grid gap-4 lg:grid-cols-2 xl:grid-cols-3">{upcoming.map(o => <OrderCard key={o.id} o={o} extra={o.preparation_start_at && <span className="text-xs text-brown">start prep ~{format(new Date(o.preparation_start_at), 'h:mm a')}</span>} />)}</div>}</section>
      </>}
      <Dialog.Root open={!!rejecting} onOpenChange={o => !o && setRejecting(null)}>
        <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-charcoal/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6">
            <Dialog.Title className="font-display text-lg font-bold">Reject {rejecting?.order_number}?</Dialog.Title>
            <Dialog.Description className="mt-1 text-sm text-brown">The student is notified with your reason.{rejecting?.payment_status === 'PAID' && ' This order is paid, so a refund will be flagged as pending.'}</Dialog.Description>
            <textarea value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={200} placeholder="Reason (required), e.g. out of stock" aria-label="Rejection reason" className="mt-3 w-full rounded-lg border border-border p-3 text-sm outline-none focus:border-primary" />
            <div className="mt-4 flex justify-end gap-2"><Button variant="secondary" onClick={() => setRejecting(null)}>Back</Button>
              <Button variant="danger" disabled={!reason.trim() || busy === rejecting?.id} onClick={() => rejecting && act(rejecting, 'REJECTED', reason.trim())}>Reject order</Button></div>
          </Dialog.Content></Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
