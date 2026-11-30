import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import * as Dialog from '@radix-ui/react-dialog'
import toast from 'react-hot-toast'
import { Pencil, Plus, X } from 'lucide-react'
import { useAdminOutlets, useOutletVendors, useProfiles } from '@/hooks/useAdmin'
import { assignVendor, unassignVendor, uploadOutletImage } from '@/services/admin'
import { createOutlet, updateOutlet } from '@/services/outlets'
import { outletFormSchema, type OutletFormValues } from '@/schemas/admin'
import { Field, inputCls } from '@/components/common/AuthShell'
import { FoodImage } from '@/components/common/FoodImage'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'
import { formatTime } from '@/lib/utils'
import type { Outlet } from '@/types/database'

function OutletDialog({ outlet, onClose }: { outlet: Outlet | 'new' | null; onClose: () => void }) {
  const qc = useQueryClient()
  const editing = outlet && outlet !== 'new' ? outlet : null
  const [img, setImg] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm<OutletFormValues>({ resolver: zodResolver(outletFormSchema) })
  useEffect(() => {
    if (!outlet) return
    reset(editing ? { name: editing.name, description: editing.description ?? '', location: editing.location, opening_time: editing.opening_time.slice(0, 5), closing_time: editing.closing_time.slice(0, 5), is_active: editing.is_active }
      : { name: '', description: '', location: '', opening_time: '09:00', closing_time: '21:00', is_active: true })
    setImg(editing?.image_url ?? null)
  }, [outlet, editing, reset])

  async function onSubmit(v: OutletFormValues) {
    try {
      const payload = { ...v, description: v.description || null, image_url: img }
      if (editing) await updateOutlet(editing.id, payload); else await createOutlet(payload)
      await qc.invalidateQueries({ queryKey: ['admin-outlets'] }); toast.success(editing ? 'Outlet updated' : 'Outlet created'); onClose()
    } catch (e) { toast.error((e as { code?: string }).code === '23505' ? 'An outlet with that name already exists.' : 'Could not save outlet') }
  }
  async function onFile(f?: File) {
    if (!f) return; setUploading(true)
    try { setImg(await uploadOutletImage(f)) } catch (e) { toast.error((e as Error).message) } finally { setUploading(false) }
  }
  return (
    <Dialog.Root open={!!outlet} onOpenChange={o => !o && onClose()}>
      <Dialog.Portal><Dialog.Overlay className="fixed inset-0 z-40 bg-charcoal/50" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl bg-white p-6">
          <Dialog.Title className="font-display text-lg font-bold">{editing ? 'Edit outlet' : 'Add outlet'}</Dialog.Title>
          <Dialog.Description className="sr-only">Outlet details</Dialog.Description>
          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-4 space-y-4">
            <Field label="Name" error={errors.name?.message}><input className={inputCls} {...register('name')} /></Field>
            <Field label="Location (campus block)" error={errors.location?.message}><input className={inputCls} {...register('location')} /></Field>
            <Field label="Description" error={errors.description?.message}><textarea rows={2} className={`${inputCls} h-auto py-2`} {...register('description')} /></Field>
            <div className="grid grid-cols-2 gap-4">
              <Field label="Opens" error={errors.opening_time?.message}><input type="time" className={inputCls} {...register('opening_time')} /></Field>
              <Field label="Closes" error={errors.closing_time?.message}><input type="time" className={inputCls} {...register('closing_time')} /></Field></div>
            <div className="flex items-center gap-3"><FoodImage src={img} alt="Outlet" className="h-16 w-24 rounded-lg" />
              <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Outlet image" disabled={uploading} onChange={e => onFile(e.target.files?.[0])} className="text-sm" /></div>
            <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#F47B38]" {...register('is_active')} />Active (visible to students)</label>
            <div className="flex justify-end gap-2"><Button type="button" variant="secondary" onClick={onClose}>Cancel</Button><Button type="submit" disabled={isSubmitting || uploading}>{isSubmitting ? 'Saving…' : 'Save'}</Button></div>
          </form>
        </Dialog.Content></Dialog.Portal>
    </Dialog.Root>
  )
}

export default function AdminOutlets() {
  const { data, isLoading, isError, refetch } = useAdminOutlets()
  const links = useOutletVendors(), vendors = useProfiles('vendor')
  const qc = useQueryClient()
  const [dlg, setDlg] = useState<Outlet | 'new' | null>(null)
  const refresh = () => { qc.invalidateQueries({ queryKey: ['admin-outlets'] }); qc.invalidateQueries({ queryKey: ['admin-outlet-vendors'] }) }

  async function toggle(o: Outlet) {
    try { await updateOutlet(o.id, { is_active: !o.is_active }); toast.success(o.is_active ? 'Outlet deactivated' : 'Outlet activated'); refresh() } catch { toast.error('Could not update') }
  }
  async function assign(outletId: string, userId: string) {
    if (!userId) return
    try { await assignVendor(outletId, userId); refresh() } catch { toast.error('Already assigned or not allowed') }
  }
  async function remove(id: string) { try { await unassignVendor(id); refresh() } catch { toast.error('Could not remove') } }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between"><h1 className="font-display text-2xl font-bold">Outlets</h1><Button size="sm" onClick={() => setDlg('new')}><Plus className="h-4 w-4" />Add outlet</Button></div>
      {isLoading ? <Skeleton className="h-64" /> : isError || !data ? <ErrorState onRetry={() => refetch()} />
        : !data.length ? <EmptyState title="No outlets" hint="Add the first campus outlet." /> : (
        <ul className="grid gap-4 lg:grid-cols-2">{data.map(o => {
          const mine = links.data?.filter(l => l.outlet_id === o.id) ?? []
          const free = vendors.data?.filter(v => !mine.some(m => m.user_id === v.id)) ?? []
          return (
            <li key={o.id} className="rounded-xl border border-border bg-white p-4">
              <div className="flex gap-3"><FoodImage src={o.image_url} alt={o.name} className="h-16 w-20 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1"><p className="font-display font-bold">{o.name}</p><p className="text-sm text-brown">{o.location} · {formatTime(o.opening_time)}–{formatTime(o.closing_time)}</p>
                  <span className={`mt-1 inline-block rounded-full px-2 py-0.5 text-xs ${o.is_active ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>{o.is_active ? 'Active' : 'Inactive'}</span></div>
                <div className="flex flex-col gap-1"><Button size="sm" variant="secondary" aria-label={`Edit ${o.name}`} onClick={() => setDlg(o)}><Pencil className="h-4 w-4" /></Button>
                  <Button size="sm" variant="ghost" onClick={() => toggle(o)}>{o.is_active ? 'Deactivate' : 'Activate'}</Button></div></div>
              <div className="mt-3 border-t border-border pt-3"><p className="mb-1 text-xs font-medium text-brown">Vendors</p>
                <div className="flex flex-wrap gap-2">{mine.length === 0 && <span className="text-sm text-brown">None assigned</span>}
                  {mine.map(m => <span key={m.id} className="flex items-center gap-1 rounded-full bg-cream px-2 py-1 text-xs">{m.profile?.full_name ?? m.user_id}<button aria-label={`Remove ${m.profile?.full_name}`} onClick={() => remove(m.id)}><X className="h-3 w-3" /></button></span>)}</div>
                {free.length > 0 && <select aria-label={`Assign vendor to ${o.name}`} className="mt-2 h-9 rounded-lg border border-border bg-white px-2 text-sm" value="" onChange={e => assign(o.id, e.target.value)}><option value="">Assign vendor…</option>{free.map(v => <option key={v.id} value={v.id}>{v.full_name}</option>)}</select>}
              </div>
            </li>)})}</ul>)}
      <OutletDialog outlet={dlg} onClose={() => setDlg(null)} />
    </div>
  )
}
