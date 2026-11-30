import { formatDistanceToNow } from 'date-fns'
import { useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useNotifications } from '@/hooks/useNotifications'
import { markAllRead, markNotificationRead } from '@/services/notifications'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'

export default function Notifications() {
  const { user } = useAuth()
  const { list, unread } = useNotifications()
  const qc = useQueryClient()
  const refresh = () => { qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['unread'] }) }
  return (
    <div className="mx-auto max-w-2xl space-y-4 p-4">
      <div className="flex items-center justify-between"><h1 className="font-display text-2xl font-bold">Notifications</h1>
        {unread > 0 && <Button size="sm" variant="secondary" onClick={async () => { await markAllRead(user!.id); refresh() }}><CheckCheck className="h-4 w-4" />Mark all read</Button>}</div>
      {list.isLoading ? [0, 1, 2].map(i => <Skeleton key={i} className="h-16" />)
        : list.isError ? <ErrorState onRetry={() => list.refetch()} />
        : !list.data?.length ? <EmptyState title="You're all caught up" hint="Order updates and pickup reminders show up here." />
        : <ul className="space-y-2">{list.data.map(n => (
          <li key={n.id}>
            <Link to={n.order_id ? `/student/orders/${n.order_id}` : '#'} onClick={async () => { if (!n.is_read) { await markNotificationRead(n.id); refresh() } }}
              className={`flex gap-3 rounded-xl border p-3 ${n.is_read ? 'border-border bg-white' : 'border-primary/40 bg-cream'}`}>
              <Bell className={`mt-0.5 h-4 w-4 shrink-0 ${n.is_read ? 'text-brown' : 'text-primary'}`} />
              <div className="min-w-0 flex-1"><p className="text-sm font-semibold">{n.title}</p><p className="text-sm text-brown">{n.message}</p>
                <p className="mt-1 text-xs text-brown">{formatDistanceToNow(new Date(n.created_at), { addSuffix: true })}</p></div>
              {!n.is_read && <span className="mt-1 h-2 w-2 rounded-full bg-primary" aria-label="Unread" />}
            </Link></li>))}</ul>}
    </div>
  )
}
