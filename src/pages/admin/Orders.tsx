import { useState } from 'react'
import { format } from 'date-fns'
import toast from 'react-hot-toast'
import { useQueryClient } from '@tanstack/react-query'
import { useAdminOrders, useAdminOutlets } from '@/hooks/useAdmin'
import { requestRefund, type OrderFilters } from '@/services/admin'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'
import { formatCurrency, getPaymentStatusColor, getStatusColor } from '@/lib/utils'
import type { OrderStatus, PaymentStatus } from '@/types/database'

const STATUSES: OrderStatus[] = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'COLLECTED', 'REJECTED', 'CANCELLED', 'EXPIRED', 'UNCOLLECTED']
const PAYMENTS: PaymentStatus[] = ['PENDING', 'PAID', 'FAILED', 'REFUND_PENDING', 'REFUNDED']
const sel = 'h-10 rounded-lg border border-border bg-white px-3 text-sm'

export default function AdminOrders() {
  const [f, setF] = useState<OrderFilters>({})
  const { data, isLoading, isError, refetch } = useAdminOrders(f)
  const outlets = useAdminOutlets()
  const qc = useQueryClient()
  const set = (k: keyof OrderFilters, v: string) => setF(p => ({ ...p, [k]: v || undefined }))

  async function refund(id: string) {
    try { const r = await requestRefund(id); toast.success(r.note ?? 'Refund initiated'); qc.invalidateQueries({ queryKey: ['admin-orders'] }) }
    catch (e) { toast.error((e as { message?: string }).message ?? 'Refund failed') }
  }
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">All orders</h1>
      <div className="flex flex-wrap gap-2" role="search" aria-label="Order filters">
        <select aria-label="Outlet" className={sel} value={f.outletId ?? ''} onChange={e => set('outletId', e.target.value)}><option value="">All outlets</option>{outlets.data?.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
        <input aria-label="Date" type="date" className={sel} value={f.date ?? ''} onChange={e => set('date', e.target.value)} />
        <select aria-label="Order status" className={sel} value={f.status ?? ''} onChange={e => set('status', e.target.value)}><option value="">Any status</option>{STATUSES.map(s => <option key={s}>{s}</option>)}</select>
        <select aria-label="Payment status" className={sel} value={f.payment ?? ''} onChange={e => set('payment', e.target.value)}><option value="">Any payment</option>{PAYMENTS.map(s => <option key={s}>{s}</option>)}</select>
        {Object.values(f).some(Boolean) && <Button variant="ghost" size="sm" onClick={() => setF({})}>Clear</Button>}
      </div>
      {isLoading ? <Skeleton className="h-64" /> : isError || !data ? <ErrorState onRetry={() => refetch()} />
        : !data.length ? <EmptyState title="No orders match" hint="Try clearing a filter." /> : (
        <div className="overflow-x-auto rounded-xl border border-border bg-white">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="border-b border-border bg-cream text-xs text-brown"><tr>{['Order', 'Outlet', 'Student', 'Items', 'Total', 'Payment', 'Status', 'Placed', ''].map(h => <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-border">{data.map(o => (
              <tr key={o.id}>
                <td className="px-3 py-2 font-medium">{o.order_number}</td><td className="px-3 py-2">{o.outlet?.name}</td><td className="px-3 py-2">{o.student?.full_name}</td>
                <td className="max-w-[200px] truncate px-3 py-2">{o.order_items?.map(i => `${i.quantity}× ${i.item_name_snapshot}`).join(', ')}</td>
                <td className="px-3 py-2">{formatCurrency(Number(o.total_amount))}</td>
                <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs ${getPaymentStatusColor(o.payment_status as PaymentStatus)}`}>{o.payment_status.replace('_', ' ')}</span></td>
                <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs ${getStatusColor(o.order_status as OrderStatus)}`}>{o.order_status}</span></td>
                <td className="whitespace-nowrap px-3 py-2 text-brown">{format(new Date(o.created_at), 'd MMM, h:mm a')}</td>
                <td className="px-3 py-2">{o.payment_status === 'REFUND_PENDING' && <Button size="sm" variant="secondary" onClick={() => refund(o.id)}>Refund</Button>}</td>
              </tr>))}</tbody>
          </table>
        </div>)}
      {data && data.length >= 300 && <p className="text-xs text-brown">Showing the 300 most recent matches. Narrow the filters to see others.</p>}
    </div>
  )
}
