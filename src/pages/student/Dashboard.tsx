import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { format } from 'date-fns'
import { Search } from 'lucide-react'
import { useAuth } from '@/contexts/AuthContext'
import { useStudentOrders } from '@/hooks/useOrders'
import { useOrderAgain } from '@/hooks/useOrderAgain'
import { getCategories, getPopularItems, searchFood } from '@/services/student'
import { OutletGrid } from '@/components/student/OutletGrid'
import { FoodImage } from '@/components/common/FoodImage'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/common/States'
import { formatCurrency } from '@/lib/utils'

const ACTIVE = ['PLACED', 'ACCEPTED', 'PREPARING', 'READY']
export const greeting = (h: number) => (h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening')

export default function StudentDashboard() {
  const { profile } = useAuth()
  const orders = useStudentOrders()
  const orderAgain = useOrderAgain()
  const [q, setQ] = useState('')
  const hits = useQuery({ queryKey: ['food-search', q], queryFn: () => searchFood(q), enabled: q.trim().length >= 2 })
  const popular = useQuery({ queryKey: ['popular'], queryFn: () => getPopularItems(6) })
  const cats = useQuery({ queryKey: ['categories'], queryFn: getCategories })
  const active = orders.data?.filter(o => ACTIVE.includes(o.order_status)) ?? []
  const recent = orders.data?.filter(o => !ACTIVE.includes(o.order_status)).slice(0, 3) ?? []

  return (
    <div className="mx-auto max-w-6xl space-y-10 px-4 py-6">
      <header><h1 className="font-display text-2xl font-bold sm:text-3xl">{greeting(new Date().getHours())}, {profile?.full_name?.split(' ')[0] ?? 'there'}</h1>
        <p className="text-brown">What are you craving today?</p>
        <div className="relative mt-4 max-w-xl"><Search className="absolute left-3 top-3.5 h-4 w-4 text-brown" aria-hidden />
          <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search for a dish, e.g. burger" aria-label="Search food" className="h-11 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-sm outline-none focus:border-primary" /></div>
        {q.trim().length >= 2 && (
          <div className="mt-3 max-w-xl">{hits.isLoading ? <Skeleton className="h-16" /> : !hits.data?.length ? <p className="text-sm text-brown">No dishes match “{q}”.</p> : (
            <ul className="divide-y divide-border rounded-xl border border-border bg-white">{hits.data.map(h => (
              <li key={h.id}><Link to={`/outlets/${h.outlet.id}`} className="flex items-center gap-3 p-3 hover:bg-cream">
                <FoodImage src={h.image_url} alt={h.name} className="h-12 w-12 rounded-lg" />
                <div className="min-w-0 flex-1"><p className="font-medium">{h.name}</p><p className="text-xs text-brown">{h.outlet.name} · {formatCurrency(h.price)}{!h.is_available && ' · unavailable'}</p></div></Link></li>))}</ul>)}</div>)}
      </header>

      {active.length > 0 && <section aria-labelledby="act"><h2 id="act" className="mb-3 font-display text-xl font-bold">Active orders</h2>
        <div className="grid gap-3 sm:grid-cols-2">{active.map(o => (
          <Link key={o.id} to={`/student/orders/${o.id}`} className="rounded-xl border border-primary/40 bg-cream p-4 hover:shadow-sm">
            <div className="flex justify-between"><span className="font-display font-bold">{o.order_number}</span><span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-white">{o.order_status}</span></div>
            <p className="text-sm text-brown">{o.outlet?.name} · pickup {format(new Date(o.scheduled_pickup_at), 'h:mm a')}</p></Link>))}</div></section>}

      <section aria-labelledby="out"><div className="mb-3 flex items-end justify-between"><h2 id="out" className="font-display text-xl font-bold">Available outlets</h2><Link to="/student/outlets" className="text-sm font-medium text-primary">See all</Link></div><OutletGrid limit={3} /></section>

      <section aria-labelledby="pop"><h2 id="pop" className="mb-3 font-display text-xl font-bold">Popular right now</h2>
        {popular.isLoading ? <Skeleton className="h-28" /> : !popular.data?.length
          ? <EmptyState title="Popular dishes appear here" hint="Rankings are based on real orders from the last 30 days, so this fills in once the campus starts ordering." />
          : <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{popular.data.map(p => (
            <Link key={p.menu_item_id} to={`/outlets/${p.outlet_id}`} className="flex gap-3 rounded-xl border border-border bg-white p-3 hover:shadow-sm">
              <FoodImage src={p.image_url} alt={p.name} className="h-16 w-16 rounded-lg" />
              <div className="min-w-0"><p className="font-medium">{p.name}</p><p className="text-xs text-brown">{p.outlet_name}</p><p className="text-sm font-semibold">{formatCurrency(p.price)}</p></div></Link>))}</div>}</section>

      {!!cats.data?.length && <section aria-labelledby="cat"><h2 id="cat" className="mb-3 font-display text-xl font-bold">Categories</h2>
        <div className="flex flex-wrap gap-2">{cats.data.map(c => <button key={c} onClick={() => { setQ(c); window.scrollTo({ top: 0, behavior: 'smooth' }) }} className="rounded-full border border-border bg-white px-4 py-1.5 text-sm hover:bg-cream">{c}</button>)}</div></section>}

      <section aria-labelledby="rec"><div className="mb-3 flex items-end justify-between"><h2 id="rec" className="font-display text-xl font-bold">Recent orders</h2><Link to="/student/orders" className="text-sm font-medium text-primary">History</Link></div>
        {orders.isLoading ? <Skeleton className="h-24" /> : !recent.length ? <p className="text-sm text-brown">Your finished orders will appear here.</p>
          : <div className="grid gap-3 sm:grid-cols-3">{recent.map(o => (
            <div key={o.id} className="rounded-xl border border-border bg-white p-4"><p className="font-medium">{o.outlet?.name}</p>
              <p className="line-clamp-2 text-sm text-brown">{o.order_items.map(i => `${i.quantity}× ${i.item_name_snapshot}`).join(', ')}</p>
              <Button size="sm" variant="secondary" className="mt-3" onClick={() => orderAgain(o)}>Order again</Button></div>))}</div>}</section>
    </div>
  )
}
