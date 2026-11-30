import { useAnalyticsOrders, useCounts } from '@/hooks/useAdmin'
import { adminTotals, peakPickupHours, popularOutlets } from '@/lib/analytics'
import { BarSeries, ChartCard } from '@/components/admin/Charts'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/common/States'
import { formatCurrency } from '@/lib/utils'

export default function AdminDashboard() {
  const orders = useAnalyticsOrders(30), counts = useCounts()
  if (orders.isLoading || counts.isLoading) return <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">{Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-24" />)}</div>
  if (orders.isError || counts.isError || !orders.data || !counts.data) return <ErrorState onRetry={() => { orders.refetch(); counts.refetch() }} />
  const t = adminTotals(orders.data, new Date())
  const tiles: [string, string | number][] = [['Registered students', counts.data.students], ['Active outlets', counts.data.activeOutlets], ['Orders (30 days)', t.totalOrders], ["Today's orders", t.todayOrders],
    ['Completed', t.completed], ['Revenue (30 days)', formatCurrency(t.revenue)]]
  const outlets = popularOutlets(orders.data), peak = peakPickupHours(orders.data)
  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Platform overview</h1>
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">{tiles.map(([k, v]) => (
        <div key={k} className="rounded-xl border border-border bg-white p-4"><p className="text-xs text-brown">{k}</p><p className="mt-1 font-display text-2xl font-bold">{v}</p></div>))}</div>
      <p className="text-xs text-brown">Order and revenue figures cover the last 30 days. Revenue counts only confirmed payments.</p>
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Most popular outlets" empty={!outlets.length} label="Orders per outlet"><BarSeries data={outlets} x="name" y="orders" name="Orders" horizontal /></ChartCard>
        <ChartCard title="Peak ordering periods" note="By scheduled pickup hour" empty={!peak.length} label="Orders by pickup hour"><BarSeries data={peak} x="label" y="orders" name="Orders" /></ChartCard>
      </div>
    </div>
  )
}
