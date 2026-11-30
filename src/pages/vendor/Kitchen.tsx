import { useOutletContext } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import type { VendorCtx } from '@/components/layout/VendorLayout'
import { useNow, useOutletOrders } from '@/hooks/useVendor'
import { classifyKitchen, countdown } from '@/lib/kitchen'
import { OrderCard } from '@/components/vendor/OrderCard'
import { VerifyPickup } from '@/components/vendor/VerifyPickup'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/common/States'
import { updateOrderStatus } from '@/services/orders'
import type { OrderStatus, VendorOrder } from '@/types/database'

export default function Kitchen() {
  const { outlet } = useOutletContext<VendorCtx>()
  const { data, isLoading, isError, refetch } = useOutletOrders(outlet.id)
  const now = useNow(15_000)
  const qc = useQueryClient()
  async function move(o: VendorOrder, to: OrderStatus) {
    try { await updateOrderStatus(o.id, to); await qc.invalidateQueries({ queryKey: ['vendor-orders', outlet.id] }) }
    catch (e) { toast.error((e as { message?: string }).message ?? 'Failed') }
  }
  if (isLoading) return <Skeleton className="h-64" />
  if (isError) return <ErrorState onRetry={() => refetch()} />
  const b = classifyKitchen(data ?? [], now)
  const col = (title: string, hint: string, list: VendorOrder[], action?: (o: VendorOrder) => React.ReactNode, tone = '') => (
    <section aria-label={title} className="min-w-0">
      <h2 className={`mb-1 font-display font-semibold ${tone}`}>{title} <span className="text-brown">({list.length})</span></h2>
      <p className="mb-3 text-xs text-brown">{hint}</p>
      <div className="space-y-3">{list.length === 0 ? <p className="rounded-lg border border-dashed border-border p-4 text-sm text-brown">Empty</p> : list.map(o => {
        const c = countdown(o.preparation_start_at ?? o.scheduled_pickup_at, now), p = countdown(o.scheduled_pickup_at, now)
        return <OrderCard key={o.id} o={o} extra={<span className={`rounded px-2 py-0.5 text-xs font-medium ${(o.order_status === 'ACCEPTED' ? c.late : p.late) ? 'bg-error/10 text-error' : 'bg-cream text-brown'}`}>{o.order_status === 'ACCEPTED' ? `start ${c.text}` : `pickup ${p.text}`}</span>}>{action?.(o)}</OrderCard>
      })}</div>
    </section>)
  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Kitchen queue</h1>
      <VerifyPickup outletId={outlet.id} />
      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-4">
        {col('Prepare now', 'Accepted, start time reached', b.prepareNow, o => <Button size="sm" onClick={() => move(o, 'PREPARING')}>Start preparing</Button>, 'text-primary')}
        {col('Upcoming', 'Accepted, start time later', b.upcoming)}
        {col('In progress', 'Being prepared', b.inProgress, o => <Button size="sm" onClick={() => move(o, 'READY')}>Mark ready</Button>)}
        {col('Ready', 'Waiting for the student', b.ready, undefined, 'text-success')}
      </div>
    </div>
  )
}
