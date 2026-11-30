import { useMemo, useState } from 'react'
import { format } from 'date-fns'
import { useSlots } from '@/hooks/useSlots'
import { slotInstant, slotStatus, upcomingDates, visibleSlots } from '@/lib/scheduling'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'
import type { Outlet } from '@/types/database'

const STATUS_STYLE = {
  available: 'border-border bg-white hover:border-primary',
  nearly_full: 'border-amber-300 bg-amber-50 hover:border-primary',
  full: 'border-border bg-[#F3EFEA] text-brown/60 cursor-not-allowed',
} as const
const STATUS_LABEL = { available: 'Available', nearly_full: 'Nearly full', full: 'Fully booked' } as const

export function SlotPicker({ outlet, value, onChange }: { outlet: Outlet; value: string | null; onChange: (slotId: string, startsAt: Date) => void }) {
  const [now] = useState(() => new Date())
  const dates = useMemo(() => upcomingDates(now, 4), [now])
  const [date, setDate] = useState(dates[0])
  const { data, isLoading, isError, refetch } = useSlots(outlet, date)
  const slots = useMemo(() => visibleSlots(data ?? [], new Date()), [data])

  return (
    <div>
      <div role="tablist" aria-label="Pickup date" className="flex gap-2 overflow-x-auto pb-2">
        {dates.map((d, i) => (
          <button key={d} role="tab" aria-selected={d === date} onClick={() => setDate(d)}
            className={`shrink-0 rounded-lg border px-4 py-2 text-sm font-medium ${d === date ? 'border-primary bg-primary text-white' : 'border-border bg-white hover:bg-cream'}`}>
            {i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : format(new Date(d + 'T12:00:00'), 'EEE d MMM')}
          </button>
        ))}
      </div>
      {isLoading ? <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-16" />)}</div>
        : isError ? <ErrorState message="Could not load pickup slots." onRetry={() => refetch()} />
        : slots.length === 0 ? <EmptyState title="No pickup slots" hint={outlet.is_temporarily_closed ? 'This outlet is temporarily closed.' : 'The outlet is closed or fully past for this day. Try another date.'} />
        : (
          <div role="radiogroup" aria-label="Pickup time" className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {slots.map(s => {
              const st = slotStatus({ reservedOrders: s.reserved_orders, maxOrders: s.max_orders })
              const full = st === 'full', picked = value === s.id
              return (
                <button key={s.id} role="radio" aria-checked={picked} disabled={full}
                  onClick={() => onChange(s.id, slotInstant(s.date, s.slot_start))}
                  className={`rounded-lg border p-3 text-left transition-colors ${STATUS_STYLE[st]} ${picked ? 'ring-2 ring-primary border-primary' : ''}`}>
                  <div className="font-display font-bold">{format(slotInstant(s.date, s.slot_start), 'h:mm a')}</div>
                  <div className="text-xs">{s.reserved_orders}/{s.max_orders} booked</div>
                  <div className={`text-xs font-medium ${st === 'nearly_full' ? 'text-amber-700' : full ? 'text-error' : 'text-success'}`}>{STATUS_LABEL[st]}</div>
                </button>
              )
            })}
          </div>
        )}
    </div>
  )
}
