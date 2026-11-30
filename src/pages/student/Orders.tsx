import { Link } from 'react-router-dom'
import { format } from 'date-fns'
import { useStudentOrders } from '@/hooks/useOrders'
import { useOrderAgain } from '@/hooks/useOrderAgain'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/common/States'
import { formatCurrency, getPaymentStatusColor, getStatusColor } from '@/lib/utils'

export default function Orders() {
  const { data, isLoading, isError, refetch } = useStudentOrders()
  const orderAgain = useOrderAgain()

  return (
    <div className="mx-auto max-w-3xl space-y-4 p-4">
      <h1 className="font-display text-2xl font-bold">My orders</h1>
      {isLoading ? [0, 1, 2].map(i => <Skeleton key={i} className="h-28" />)
        : isError ? <ErrorState onRetry={() => refetch()} />
        : !data?.length ? <EmptyState title="No orders yet" hint="Your orders will show up here." action={<Button asChild size="sm"><Link to="/outlets">Browse outlets</Link></Button>} />
        : data.map(o => (
          <article key={o.id} className="rounded-xl border border-border bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <div><Link to={`/student/orders/${o.id}`} className="font-display font-bold hover:text-primary">{o.order_number}</Link>
                <p className="text-sm text-brown">{o.outlet?.name} · {format(new Date(o.created_at), 'd MMM, h:mm a')}</p></div>
              <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${getStatusColor(o.order_status)}`}>{o.order_status}</span>
            </div>
            <p className="mt-2 text-sm">{o.order_items.map(i => `${i.quantity}× ${i.item_name_snapshot}`).join(', ')}</p>
            <div className="mt-3 flex items-center justify-between">
              <div className="text-sm"><b>{formatCurrency(o.total_amount)}</b> <span className={`ml-1 rounded-full px-2 py-0.5 text-xs ${getPaymentStatusColor(o.payment_status)}`}>{o.payment_status.replace('_', ' ')}</span></div>
              <Button size="sm" variant="secondary" onClick={() => orderAgain(o)}>Order again</Button>
            </div>
          </article>))}
    </div>
  )
}
