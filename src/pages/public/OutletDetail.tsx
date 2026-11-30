import { useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Clock, MapPin, Minus, Plus, Search, Timer } from 'lucide-react'
import toast from 'react-hot-toast'
import * as Dialog from '@radix-ui/react-dialog'
import { useOutletWithMenu } from '@/hooks/useOutlets'
import { useCart } from '@/contexts/CartContext'
import { useAuth } from '@/contexts/AuthContext'
import { isOutletOpen } from '@/services/outlets'
import { FoodImage } from '@/components/common/FoodImage'
import { Skeleton } from '@/components/ui/skeleton'
import { Button } from '@/components/ui/button'
import { EmptyState, ErrorState } from '@/components/common/States'
import { formatCurrency, formatTime } from '@/lib/utils'
import type { MenuItem } from '@/types/database'

export default function OutletDetail() {
  const { outletId = '' } = useParams()
  const { data, isLoading, isError, error, refetch } = useOutletWithMenu(outletId)
  const { cart, addItem, updateQuantity, confirmSwitchOutlet, cancelSwitchOutlet, pendingSwitchItem, totalItems, subtotal } = useCart()
  const { role } = useAuth()
  const [q, setQ] = useState('')
  const [cat, setCat] = useState<string>('all')

  const categories = useMemo(() => (data?.categories ?? []) as unknown as { id: string; name: string; menu_items: MenuItem[] }[], [data])
  const visible = useMemo(() => categories
    .filter(c => cat === 'all' || c.id === cat)
    .map(c => ({ ...c, items: c.menu_items.filter(i => i.name.toLowerCase().includes(q.toLowerCase())) }))
    .filter(c => c.items.length), [categories, cat, q])

  if (isLoading) return <div className="mx-auto max-w-5xl space-y-4 p-4"><Skeleton className="h-48" /><Skeleton className="h-24" /><Skeleton className="h-24" /></div>
  if (isError || !data) return <div className="mx-auto max-w-xl p-4"><ErrorState message={(error as Error)?.message ?? 'Outlet not found'} onRetry={() => refetch()} /></div>
  const { outlet } = data
  const open = isOutletOpen(outlet)
  const qty = (id: string) => cart?.items.find(i => i.menuItem.id === id)?.quantity ?? 0

  function onAdd(item: MenuItem) {
    if (role && role !== 'student') return toast.error('Only student accounts can place orders.')
    if (addItem(item, outlet.id, outlet.name) === 'added') toast.success(`${item.name} added`)
  }

  return (
    <div className="pb-24">
      <div className="relative h-48 sm:h-64">
        <FoodImage src={outlet.banner_url ?? outlet.image_url} alt={`${outlet.name} banner`} className="h-full w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-charcoal/80 to-transparent" />
        <div className="absolute inset-x-0 bottom-0 mx-auto max-w-5xl px-4 pb-5 text-white">
          <h1 className="font-display text-3xl font-extrabold">{outlet.name}</h1>
          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
            <span className="flex items-center gap-1"><MapPin className="h-4 w-4" />{outlet.location}</span>
            <span className="flex items-center gap-1"><Clock className="h-4 w-4" />{formatTime(outlet.opening_time)} – {formatTime(outlet.closing_time)}</span>
            <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${open ? 'bg-success' : 'bg-error'}`}>{outlet.is_temporarily_closed ? 'Temporarily closed' : open ? 'Accepting orders' : 'Closed now'}</span>
          </div>
        </div>
      </div>

      <div className="mx-auto max-w-5xl px-4">
        {!open && <p role="status" className="mt-4 rounded-lg bg-cream p-3 text-sm text-brown">This outlet isn't taking orders right now. You can browse the menu; pickup slots appear when it opens.</p>}
        <div className="sticky top-16 z-20 -mx-4 mt-4 space-y-3 bg-bg-light/95 px-4 py-3 backdrop-blur">
          <div className="relative">
            <Search className="absolute left-3 top-3 h-4 w-4 text-brown" aria-hidden />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search this menu" aria-label="Search menu" className="h-10 w-full rounded-lg border border-border bg-white pl-9 pr-3 text-sm outline-none focus:border-primary" />
          </div>
          <div className="flex gap-2 overflow-x-auto" role="tablist" aria-label="Categories">
            {[{ id: 'all', name: 'All' }, ...categories].map(c => (
              <button key={c.id} role="tab" aria-selected={cat === c.id} onClick={() => setCat(c.id)}
                className={`shrink-0 rounded-full border px-4 py-1.5 text-sm font-medium ${cat === c.id ? 'border-primary bg-primary text-white' : 'border-border bg-white hover:bg-cream'}`}>{c.name}</button>
            ))}
          </div>
        </div>

        {visible.length === 0 ? <EmptyState title="No items match" hint="Try a different search or category." /> : visible.map(c => (
          <section key={c.id} className="mt-6">
            <h2 className="mb-3 font-display text-xl font-bold">{c.name}</h2>
            <div className="grid gap-4 md:grid-cols-2">
              {c.items.map(item => {
                const n = qty(item.id)
                return (
                  <article key={item.id} className={`flex gap-4 rounded-xl border border-border bg-white p-3 ${item.is_available ? '' : 'opacity-60'}`}>
                    <FoodImage src={item.image_url} alt={item.name} className="h-24 w-24 shrink-0 rounded-lg" />
                    <div className="flex min-w-0 flex-1 flex-col">
                      <h3 className="font-semibold">{item.name}</h3>
                      <p className="line-clamp-2 text-sm text-brown">{item.description}</p>
                      <p className="mt-1 flex items-center gap-1 text-xs text-brown"><Timer className="h-3.5 w-3.5" />{item.preparation_minutes} min</p>
                      <div className="mt-auto flex items-center justify-between pt-2">
                        <span className="font-display font-bold">{formatCurrency(item.price)}</span>
                        {!item.is_available ? <span className="text-xs font-medium text-error">Unavailable</span> : n > 0 ? (
                          <div className="flex items-center gap-2">
                            <Button size="sm" variant="secondary" aria-label={`Remove one ${item.name}`} onClick={() => updateQuantity(item.id, n - 1)}><Minus className="h-4 w-4" /></Button>
                            <span className="w-5 text-center text-sm font-semibold" aria-live="polite">{n}</span>
                            <Button size="sm" aria-label={`Add one more ${item.name}`} onClick={() => updateQuantity(item.id, n + 1)}><Plus className="h-4 w-4" /></Button>
                          </div>
                        ) : <Button size="sm" onClick={() => onAdd(item)}>Add</Button>}
                      </div>
                    </div>
                  </article>
                )
              })}
            </div>
          </section>
        ))}
      </div>

      {totalItems > 0 && cart?.outletId === outlet.id && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-white p-3">
          <div className="mx-auto flex max-w-5xl items-center justify-between">
            <span className="text-sm"><b>{totalItems}</b> item{totalItems > 1 && 's'} · <b>{formatCurrency(subtotal)}</b></span>
            <Button asChild><Link to="/student/cart">View cart</Link></Button>
          </div>
        </div>
      )}

      <Dialog.Root open={!!pendingSwitchItem} onOpenChange={o => !o && cancelSwitchOutlet()}>
        <Dialog.Portal>
          <Dialog.Overlay className="fixed inset-0 z-40 bg-charcoal/50" />
          <Dialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-2xl bg-white p-6">
            <Dialog.Title className="font-display text-lg font-bold">Start a new cart?</Dialog.Title>
            <Dialog.Description className="mt-2 text-sm text-brown">
              Your cart has items from <b>{cart?.outletName}</b>. An order can only come from one outlet, so adding from <b>{pendingSwitchItem?.outletName}</b> will clear it.
            </Dialog.Description>
            <div className="mt-6 flex justify-end gap-2">
              <Button variant="secondary" onClick={cancelSwitchOutlet}>Keep current cart</Button>
              <Button onClick={() => pendingSwitchItem && confirmSwitchOutlet(pendingSwitchItem.menuItem, pendingSwitchItem.outletId, pendingSwitchItem.outletName)}>Clear and switch</Button>
            </div>
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </div>
  )
}
