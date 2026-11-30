import { useOutletsWithStats } from '@/hooks/useOutlets'
import { OutletCard } from './OutletCard'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'

export function OutletGrid({ limit }: { limit?: number }) {
  const { data, isLoading, isError, error, refetch } = useOutletsWithStats()
  if (isLoading) return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map(i => <Skeleton key={i} className="h-80" />)}</div>
  if (isError) return <ErrorState message={(error as Error)?.message} onRetry={() => refetch()} />
  if (!data?.length) return <EmptyState title="No outlets yet" hint="Outlets added by the campus admin will appear here." />
  return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{(limit ? data.slice(0, limit) : data).map(o => <OutletCard key={o.id} outlet={o} />)}</div>
}
