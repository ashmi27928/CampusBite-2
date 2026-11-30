import { useState } from 'react'
import { format } from 'date-fns'
import { useQuery } from '@tanstack/react-query'
import { getOutletFeedback } from '@/services/student'
import { useAdminOutlets } from '@/hooks/useAdmin'
import { Stars } from '@/components/student/FeedbackForm'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'

export default function AdminFeedback() {
  const [outletId, setOutletId] = useState('')
  const outlets = useAdminOutlets()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['feedback-all', outletId], queryFn: () => getOutletFeedback(outletId || undefined) })
  const avg = data?.length ? data.reduce((s, f) => s + f.rating, 0) / data.length : null
  return (
    <div className="space-y-4">
      <h1 className="font-display text-2xl font-bold">Feedback</h1>
      <div className="flex flex-wrap items-center gap-4">
        <select aria-label="Outlet" value={outletId} onChange={e => setOutletId(e.target.value)} className="h-10 rounded-lg border border-border bg-white px-3 text-sm"><option value="">All outlets</option>{outlets.data?.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select>
        {avg !== null && <p className="text-sm"><b className="font-display text-xl">{avg.toFixed(1)}</b> / 5 average · {data!.length} review{data!.length > 1 && 's'}</p>}
      </div>
      {isLoading ? <Skeleton className="h-48" /> : isError ? <ErrorState onRetry={() => refetch()} /> : !data?.length ? <EmptyState title="No feedback yet" hint="Students can rate an order after collecting it." /> : (
        <ul className="space-y-3">{data.map(f => (
          <li key={f.id} className="rounded-xl border border-border bg-white p-4"><div className="flex items-center justify-between"><Stars value={f.rating} /><span className="text-xs text-brown">{format(new Date(f.created_at), 'd MMM yyyy')}</span></div>
            {f.comment && <p className="mt-2 text-sm">{f.comment}</p>}<p className="mt-1 text-xs text-brown">{f.student?.full_name} · {f.outlet?.name}</p></li>))}</ul>)}
    </div>
  )
}
