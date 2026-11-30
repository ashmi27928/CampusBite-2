import { useOutletContext } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { VendorCtx } from '@/components/layout/VendorLayout'
import { useNow, useOutletOrders } from '@/hooks/useVendor'
import { vendorStats } from '@/lib/kitchen'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'
import { formatCurrency } from '@/lib/utils'

export default function VendorDashboard() {
  const { outlet } = useOutletContext<VendorCtx>()
  const { data, isLoading, isError, refetch } = useOutletOrders(outlet.id)
  const now = useNow(60_000)
  if (isLoading) return <div className="grid gap-4 sm:grid-cols-3">{Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  const s = vendorStats(data, now)
  const tiles = [['Orders today', s.totalToday], ['Upcoming', s.upcoming], ['Preparing', s.preparing], ['Ready for pickup', s.ready], ['Completed', s.completed], ['Revenue today', formatCurrency(s.revenueToday)]]
  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">{outlet.name}</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">{tiles.map(([k, v]) => (
        <div key={k} className="rounded-xl border border-border bg-white p-4"><p className="text-xs text-brown">{k}</p><p className="mt-1 font-display text-2xl font-bold">{v}</p></div>))}</div>
      <p className="text-xs text-brown">Revenue counts only orders with confirmed payment (online verified, or pay-at-pickup collected).</p>
      <section className="rounded-xl border border-border bg-white p-4"><h2 className="mb-3 font-display font-semibold">Popular items today</h2>
        {s.popular.length === 0 ? <EmptyState title="No orders yet today" /> : (
          <div className="h-64" role="img" aria-label="Bar chart of items ordered today"><ResponsiveContainer width="100%" height="100%">
            <BarChart data={s.popular} layout="vertical" margin={{ left: 16 }}><CartesianGrid horizontal={false} stroke="#E8E0D8" /><XAxis type="number" allowDecimals={false} /><YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 12 }} />
              <Tooltip /><Bar dataKey="qty" name="Quantity" fill="#F47B38" radius={[0, 4, 4, 0]} /></BarChart></ResponsiveContainer></div>)}</section>
    </div>
  )
}
