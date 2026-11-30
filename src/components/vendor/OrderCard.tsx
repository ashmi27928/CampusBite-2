import { format } from 'date-fns'
import type { ReactNode } from 'react'
import { formatCurrency, getPaymentStatusColor } from '@/lib/utils'
import type { VendorOrder } from '@/types/database'

export function OrderCard({ o, children, extra }: { o: VendorOrder; children?: ReactNode; extra?: ReactNode }) {
  return (
    <article className="rounded-xl border border-border bg-white p-4 shadow-sm">
      <div className="flex items-start justify-between gap-2">
        <div><p className="font-display font-bold">{o.order_number}</p>
          <p className="text-sm text-brown">{o.student?.full_name ?? 'Student'}{o.student?.student_id && ` · ${o.student.student_id}`}</p></div>
        <div className="text-right"><p className="text-sm font-semibold">Pickup {format(new Date(o.scheduled_pickup_at), 'h:mm a')}</p>
          <p className="text-xs text-brown">Placed {format(new Date(o.created_at), 'h:mm a')}</p></div>
      </div>
      <ul className="mt-3 space-y-0.5 text-sm">{o.order_items.map(i => <li key={i.id}><b>{i.quantity}×</b> {i.item_name_snapshot}</li>)}</ul>
      {o.special_instructions && <p className="mt-2 rounded bg-cream px-2 py-1 text-xs">Note: {o.special_instructions}</p>}
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <b>{formatCurrency(o.total_amount)}</b>
        <span className={`rounded-full px-2 py-0.5 text-xs ${getPaymentStatusColor(o.payment_status)}`}>{o.payment_status.replace('_', ' ')}</span>
        <span className="text-xs text-brown">{o.payment_method === 'PAY_AT_PICKUP' ? 'collect at counter' : 'online'}</span>
        {extra}
      </div>
      {children && <div className="mt-3 flex gap-2">{children}</div>}
    </article>
  )
}
