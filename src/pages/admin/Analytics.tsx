import { useState } from 'react'
import { CapNotice, RangePicker, type Range } from '@/components/admin/RangePicker'
import { ANALYTICS_ROW_CAP } from '@/services/admin'
import { useAnalyticsOrders } from '@/hooks/useAdmin'
import { completionRate, dailyVolume, peakPickupHours, popularItems, revenueByOutlet } from '@/lib/analytics'
import { BarSeries, ChartCard, LineSeries } from '@/components/admin/Charts'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/common/States'

export default function AdminAnalytics() {
  const [range, setRange] = useState<Range>(30)
  const { data, isLoading, isError, refetch } = useAnalyticsOrders(range)
  if (isLoading) return <Skeleton className="h-96" />
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  const now = new Date(), daily = dailyVolume(data, range, now), rate = completionRate(data)
  const weekly = [0, 1, 2, 3].map(w => ({ week: w === 0 ? 'This week' : `${w}w ago`, orders: dailyVolume(data, 28, now).slice(21 - w * 7, 28 - w * 7).reduce((s, d) => s + d.orders, 0) })).reverse()
  const rev = revenueByOutlet(data), items = popularItems(data), peak = peakPickupHours(data)
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Analytics <span className="text-sm font-normal text-brown">· last {range} days</span></h1>
        <RangePicker value={range} onChange={setRange} />
      </div>
      <CapNotice shown={data.length} cap={ANALYTICS_ROW_CAP} />
      <div className="rounded-xl border border-border bg-white p-4"><p className="text-xs text-brown">Order completion rate</p>
        <p className="font-display text-3xl font-bold">{rate === null ? '—' : `${Math.round(rate * 100)}%`}</p>
        <p className="text-xs text-brown">Collected ÷ finished orders (collected, rejected, cancelled, expired). Open orders are excluded.</p></div>
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Daily order volume" note={`Last ${range} days`} empty={!data.length} label="Daily orders"><LineSeries data={daily} x="date" y="orders" name="Orders" /></ChartCard>
        <ChartCard title="Weekly trend" empty={!data.length} label="Orders per week"><BarSeries data={weekly} x="week" y="orders" name="Orders" /></ChartCard>
        <ChartCard title="Revenue by outlet (₹)" note="Confirmed payments only" empty={!rev.length} label="Revenue per outlet"><BarSeries data={rev} x="name" y="revenue" name="Revenue ₹" horizontal /></ChartCard>
        <ChartCard title="Popular food items" empty={!items.length} label="Items ordered"><BarSeries data={items} x="name" y="qty" name="Quantity" horizontal /></ChartCard>
        <ChartCard title="Peak pickup times" empty={!peak.length} label="Orders by pickup hour"><BarSeries data={peak} x="label" y="orders" name="Orders" /></ChartCard>
      </div>
    </div>
  )
}
