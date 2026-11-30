import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { getOutletAnalyticsOrders, getOutletOrders, getVendorMenu, getVendorOutlets } from '@/services/vendor'

export function useVendorOutlets() {
  const { user } = useAuth()
  return useQuery({ queryKey: ['vendor-outlets', user?.id], queryFn: () => getVendorOutlets(user!.id), enabled: !!user })
}

/** Orders for one outlet, kept fresh by realtime plus a 20s poll in case the socket drops. */
export function useOutletOrders(outletId?: string) {
  const qc = useQueryClient()
  const key = ['vendor-orders', outletId]
  useEffect(() => {
    if (!outletId) return
    const ch = supabase.channel(`vendor-orders-${outletId}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'orders', filter: `outlet_id=eq.${outletId}` },
        () => qc.invalidateQueries({ queryKey: key }))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outletId])
  return useQuery({ queryKey: key, queryFn: () => getOutletOrders(outletId!), enabled: !!outletId, refetchInterval: 20_000 })
}

export function useVendorMenu(outletId?: string) {
  return useQuery({ queryKey: ['vendor-menu', outletId], queryFn: () => getVendorMenu(outletId!), enabled: !!outletId })
}

/** Re-render every `ms` so countdowns tick. */
export function useNow(ms = 30_000) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => { const t = setInterval(() => setNow(new Date()), ms); return () => clearInterval(t) }, [ms])
  return now
}

export const useOutletAnalytics = (outletId: string, days: number) =>
  useQuery({ queryKey: ['vendor-analytics', outletId, days], queryFn: () => getOutletAnalyticsOrders(outletId, days), staleTime: 60_000 })
