import { Check, X } from 'lucide-react'
import type { OrderStatus } from '@/types/database'

const FLOW: OrderStatus[] = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY', 'COLLECTED']
const LABEL: Record<string, string> = { PLACED: 'Placed', ACCEPTED: 'Accepted', PREPARING: 'Preparing', READY: 'Ready', COLLECTED: 'Collected' }
const TERMINAL: Record<string, string> = { REJECTED: 'Rejected by outlet', CANCELLED: 'Cancelled', EXPIRED: 'Expired', UNCOLLECTED: 'Not collected in time' }

export function OrderStatusTracker({ status }: { status: OrderStatus }) {
  if (TERMINAL[status]) {
    return <div role="status" className="flex items-center gap-2 rounded-lg bg-error/10 p-3 text-sm font-medium text-error"><X className="h-4 w-4" />{TERMINAL[status]}</div>
  }
  const idx = FLOW.indexOf(status)
  return (
    <ol className="flex items-start justify-between" aria-label="Order progress">
      {FLOW.map((s, i) => {
        const done = i < idx, cur = i === idx
        return (
          <li key={s} className="flex flex-1 flex-col items-center gap-1 text-center" aria-current={cur ? 'step' : undefined}>
            <div className="flex w-full items-center">
              <div className={`h-0.5 flex-1 ${i === 0 ? 'opacity-0' : i <= idx ? 'bg-primary' : 'bg-border'}`} />
              <span className={`grid h-8 w-8 shrink-0 place-items-center rounded-full text-xs font-bold ${done || (cur && s === 'COLLECTED') ? 'bg-success text-white' : cur ? 'bg-primary text-white ring-4 ring-primary/20' : 'bg-[#EFE7DE] text-brown'}`}>
                {done || (cur && s === 'COLLECTED') ? <Check className="h-4 w-4" /> : i + 1}
              </span>
              <div className={`h-0.5 flex-1 ${i === FLOW.length - 1 ? 'opacity-0' : i < idx ? 'bg-primary' : 'bg-border'}`} />
            </div>
            <span className={`text-xs ${cur ? 'font-semibold text-charcoal' : 'text-brown'}`}>{LABEL[s]}</span>
          </li>
        )
      })}
    </ol>
  )
}
