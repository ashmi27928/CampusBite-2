import { useEffect, useState } from 'react'
import { useNavigate, useOutletContext, useParams } from 'react-router-dom'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import type { VendorCtx } from '@/components/layout/VendorLayout'
import { useVendorMenu } from '@/hooks/useVendor'
import { createCategory, saveMenuItem, uploadMenuImage } from '@/services/vendor'
import { menuItemSchema, type MenuItemValues } from '@/schemas/vendor'
import { Field, inputCls } from '@/components/common/AuthShell'
import { FoodImage } from '@/components/common/FoodImage'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'

export default function MenuForm() {
  const { id } = useParams()
  const { outlet } = useOutletContext<VendorCtx>()
  const { data, isLoading } = useVendorMenu(outlet.id)
  const nav = useNavigate(), qc = useQueryClient()
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [newCat, setNewCat] = useState('')
  const existing = data?.items.find(i => i.id === id)
  const { register, handleSubmit, reset, setValue, formState: { errors, isSubmitting } } = useForm<MenuItemValues>({
    resolver: zodResolver(menuItemSchema), defaultValues: { is_available: true, is_vegetarian: true, preparation_minutes: 10 },
  })
  useEffect(() => {
    if (existing) { reset({ name: existing.name, description: existing.description ?? '', price: Number(existing.price), preparation_minutes: existing.preparation_minutes, category_id: existing.category_id ?? '', is_available: existing.is_available, is_vegetarian: existing.is_vegetarian }); setImageUrl(existing.image_url) }
  }, [existing, reset])

  if (isLoading) return <Skeleton className="h-64" />
  if (id && !existing) return <p className="text-sm text-brown">Item not found.</p>

  async function onFile(f?: File) {
    if (!f) return
    setUploading(true)
    try { setImageUrl(await uploadMenuImage(outlet.id, f)) } catch (e) { toast.error((e as Error).message) } finally { setUploading(false) }
  }
  async function addCat() {
    if (!newCat.trim()) return
    try { const c = await createCategory(outlet.id, newCat.trim()); await qc.invalidateQueries({ queryKey: ['vendor-menu', outlet.id] }); setValue('category_id', c.id); setNewCat('') } catch { toast.error('Could not add category') }
  }
  async function onSubmit(v: MenuItemValues) {
    try {
      await saveMenuItem({ outlet_id: outlet.id, name: v.name, description: v.description || null, price: v.price, preparation_minutes: v.preparation_minutes, category_id: v.category_id, is_available: v.is_available, is_vegetarian: v.is_vegetarian, image_url: imageUrl }, id)
      await qc.invalidateQueries({ queryKey: ['vendor-menu', outlet.id] }); toast.success('Saved'); nav('/vendor/menu')
    } catch { toast.error('Could not save item') }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-xl space-y-4">
      <h1 className="font-display text-2xl font-bold">{id ? 'Edit item' : 'New menu item'}</h1>
      <Field label="Name" error={errors.name?.message}><input className={inputCls} {...register('name')} /></Field>
      <Field label="Description" error={errors.description?.message}><textarea rows={2} className={`${inputCls} h-auto py-2`} {...register('description')} /></Field>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Price (₹)" error={errors.price?.message}><input type="number" step="0.01" inputMode="decimal" className={inputCls} {...register('price', { valueAsNumber: true })} /></Field>
        <Field label="Preparation time (min)" error={errors.preparation_minutes?.message}><input type="number" className={inputCls} {...register('preparation_minutes', { valueAsNumber: true })} /></Field>
      </div>
      <Field label="Category" error={errors.category_id?.message}>
        <select className={inputCls} {...register('category_id')}><option value="">Select…</option>{data?.categories.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <div className="flex gap-2"><input value={newCat} onChange={e => setNewCat(e.target.value)} placeholder="New category name" aria-label="New category" className={inputCls} /><Button type="button" variant="secondary" onClick={addCat}>Add</Button></div>
      <div><p className="mb-1 text-sm font-medium">Photo</p><div className="flex items-center gap-3">
        <FoodImage src={imageUrl} alt="Preview" className="h-20 w-20 rounded-lg" />
        <input type="file" accept="image/jpeg,image/png,image/webp" aria-label="Upload photo" disabled={uploading} onChange={e => onFile(e.target.files?.[0])} className="text-sm" /></div>
        <p className="mt-1 text-xs text-brown">JPG, PNG or WebP, up to 2 MB.</p></div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#F47B38]" {...register('is_available')} />Available to order</label>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4 accent-[#F47B38]" {...register('is_vegetarian')} />Vegetarian</label>
      <div className="flex gap-2"><Button type="submit" disabled={isSubmitting || uploading}>{isSubmitting ? 'Saving…' : 'Save item'}</Button><Button type="button" variant="secondary" onClick={() => nav('/vendor/menu')}>Cancel</Button></div>
    </form>
  )
}
