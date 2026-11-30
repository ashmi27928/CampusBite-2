import { useQuery } from '@tanstack/react-query'
import { useEffect } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { supabase } from '@/lib/supabase'
import { generateSlots } from '@/services/slots'
import type { Outlet } from '@/types/database'

/** Slots for one outlet/date. Re-fetches live when any slot row changes, so "fully booked" appears without refresh. */
export function useSlots(outlet: Outlet | undefined, date: string) {
  const qc = useQueryClient()
  const key = ['slots', outlet?.id, date]
  useEffect(() => {
    if (!outlet) return
    const ch = supabase.channel(`slots-${outlet.id}-${date}`)
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'pickup_slots', filter: `outlet_id=eq.${outlet.id}` },
        () => qc.invalidateQueries({ queryKey: key }))
      .subscribe()
    return () => { supabase.removeChannel(ch) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [outlet?.id, date])
  return useQuery({ queryKey: key, queryFn: () => generateSlots(outlet!, date), enabled: !!outlet, refetchInterval: 30_000 })
}
