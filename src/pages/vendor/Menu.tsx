import { useState } from 'react'
import { Link, useOutletContext } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import type { VendorCtx } from '@/components/layout/VendorLayout'
import { useVendorMenu } from '@/hooks/useVendor'
import { deleteMenuItem, setItemAvailability } from '@/services/vendor'
import { FoodImage } from '@/components/common/FoodImage'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'
import { formatCurrency } from '@/lib/utils'

export default function VendorMenu() {
  const { outlet } = useOutletContext<VendorCtx>()
  const { data, isLoading, isError, refetch } = useVendorMenu(outlet.id)
  const qc = useQueryClient()
  const [confirmId, setConfirmId] = useState<string | null>(null)
  const refresh = () => qc.invalidateQueries({ queryKey: ['vendor-menu', outlet.id] })

  async function toggle(id: string, v: boolean) {
    try { await setItemAvailability(id, v); toast.success(v ? 'Marked available' : 'Marked unavailable'); refresh() } catch { toast.error('Could not update') }
  }
  async function remove(id: string) {
    try {
      const r = await deleteMenuItem(id)
      if (r === 'in_use') { await setItemAvailability(id, false); toast('This item is in past orders, so it was deactivated instead of deleted.', { icon: 'ℹ️' }) }
      else toast.success('Item deleted')
      refresh()
    } catch { toast.error('Could not delete') } finally { setConfirmId(null) }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between"><h1 className="font-display text-2xl font-bold">Menu</h1>
        <Button asChild size="sm"><Link to="/vendor/menu/new"><Plus className="h-4 w-4" />Add item</Link></Button></div>
      {isLoading ? <Skeleton className="h-64" /> : isError || !data ? <ErrorState onRetry={() => refetch()} />
        : data.items.length === 0 ? <EmptyState title="No menu items yet" hint="Add your first item so students can order." />
        : data.categories.concat([{ id: '', outlet_id: outlet.id, name: 'Uncategorised', sort_order: 99 } as never]).map(c => {
          const items = data.items.filter(i => (i.category_id ?? '') === c.id)
          if (!items.length) return null
          return (
            <section key={c.id || 'none'}><h2 className="mb-2 font-display font-semibold">{c.name}</h2>
              <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-white">
                {items.map(i => (
                  <li key={i.id} className="flex flex-wrap items-center gap-3 p-3">
                    <FoodImage src={i.image_url} alt={i.name} className="h-14 w-14 rounded-lg" />
                    <div className="min-w-0 flex-1"><p className={`font-medium ${i.is_available ? '' : 'text-brown line-through'}`}>{i.name}</p>
                      <p className="text-sm text-brown">{formatCurrency(i.price)} · {i.preparation_minutes} min</p></div>
                    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={i.is_available} onChange={e => toggle(i.id, e.target.checked)} className="h-4 w-4 accent-[#F47B38]" />Available</label>
                    <Button asChild size="sm" variant="secondary" aria-label={`Edit ${i.name}`}><Link to={`/vendor/menu/${i.id}/edit`}><Pencil className="h-4 w-4" /></Link></Button>
                    {confirmId === i.id
                      ? <span className="flex items-center gap-1 text-sm">Delete? <Button size="sm" variant="danger" onClick={() => remove(i.id)}>Yes</Button><Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>No</Button></span>
                      : <Button size="sm" variant="ghost" aria-label={`Delete ${i.name}`} onClick={() => setConfirmId(i.id)}><Trash2 className="h-4 w-4 text-error" /></Button>}
                  </li>))}
              </ul></section>)
        })}
    </div>
  )
}
