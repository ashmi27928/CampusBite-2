import { useOutletContext } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import type { VendorCtx } from '@/components/layout/VendorLayout'
import { useState } from 'react'
import { useOutletAnalytics } from '@/hooks/useVendor'
import { CapNotice, RangePicker, type Range } from '@/components/admin/RangePicker'
import { ANALYTICS_ROW_CAP } from '@/services/vendor'
import { getOutletFeedback } from '@/services/student'
import { completionRate, dailyVolume, peakPickupHours, popularItems, type AOrder } from '@/lib/analytics'
import { BarSeries, ChartCard, LineSeries } from '@/components/admin/Charts'
import { Stars } from '@/components/student/FeedbackForm'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/common/States'

export default function VendorAnalytics() {
  const { outlet } = useOutletContext<VendorCtx>()
  const [range, setRange] = useState<Range>(30)
  const orders = useOutletAnalytics(outlet.id, range)
  const fb = useQuery({ queryKey: ['feedback', 'outlet', outlet.id], queryFn: () => getOutletFeedback(outlet.id) })
  if (orders.isLoading) return <Skeleton className="h-96" />
  if (orders.isError || !orders.data) return <ErrorState onRetry={() => orders.refetch()} />
  const data = orders.data as AOrder[], rate = completionRate(data)
  const avg = fb.data?.length ? fb.data.reduce((s, f) => s + f.rating, 0) / fb.data.length : null
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-2xl font-bold">Analytics <span className="text-sm font-normal text-brown">· last {range} days</span></h1>
        <RangePicker value={range} onChange={setRange} />
      </div>
      <CapNotice shown={data.length} cap={ANALYTICS_ROW_CAP} />
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-border bg-white p-4"><p className="text-xs text-brown">Completion rate</p><p className="font-display text-3xl font-bold">{rate === null ? '—' : `${Math.round(rate * 100)}%`}</p></div>
        <div className="rounded-xl border border-border bg-white p-4"><p className="text-xs text-brown">Average rating</p>{avg === null ? <p className="font-display text-3xl font-bold">—</p> : <div className="flex items-center gap-3"><p className="font-display text-3xl font-bold">{avg.toFixed(1)}</p><Stars value={Math.round(avg)} /><span className="text-xs text-brown">{fb.data!.length} reviews</span></div>}</div>
      </div>
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Orders per day" note={`Last ${range} days`} empty={!data.length} label="Daily orders"><LineSeries data={dailyVolume(data, range, new Date())} x="date" y="orders" name="Orders" /></ChartCard>
        <ChartCard title="Peak pickup times" empty={!data.length} label="Orders by hour"><BarSeries data={peakPickupHours(data)} x="label" y="orders" name="Orders" /></ChartCard>
        <ChartCard title="Popular items" empty={!data.length} label="Items ordered"><BarSeries data={popularItems(data)} x="name" y="qty" name="Quantity" horizontal /></ChartCard>
      </div>
    </div>
  )
}
