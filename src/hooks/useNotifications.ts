import { useEffect } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useAuth } from '@/contexts/AuthContext'
import { getNotifications, subscribeToNotifications, unreadCount } from '@/services/notifications'
import { supabase } from '@/lib/supabase'

/**
 * Realtime subscription. Mount this EXACTLY ONCE (in the layout): the channel name is fixed per user and
 * supabase-js throws if a second component adds callbacks to an already-subscribed channel.
 * Designed so browser/mobile push can later be added alongside it.
 */
export function useNotificationRealtime() {
  const { user, role } = useAuth()
  const qc = useQueryClient()
  const enabled = !!user && role === 'student'
  useEffect(() => {
    if (!enabled || !user) return
    const ch = subscribeToNotifications(user.id, n => {
      toast(`${n.title}: ${n.message}`, { icon: '🔔' })
      qc.invalidateQueries({ queryKey: ['notifications'] }); qc.invalidateQueries({ queryKey: ['unread'] })
    })
    return () => { supabase.removeChannel(ch) }
  }, [enabled, user, qc])
}

/** Read-only data hook; safe to use in any number of components. A 30s poll covers a dropped socket. */
export function useNotifications() {
  const { user, role } = useAuth()
  const enabled = !!user && role === 'student'
  const list = useQuery({ queryKey: ['notifications', user?.id], queryFn: () => getNotifications(user!.id), enabled, refetchInterval: 30_000 })
  const unread = useQuery({ queryKey: ['unread', user?.id], queryFn: () => unreadCount(user!.id), enabled, refetchInterval: 30_000 })
  return { list, unread: unread.data ?? 0 }
}
