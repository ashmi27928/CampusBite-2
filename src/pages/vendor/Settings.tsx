import { useOutletContext } from 'react-router-dom'
import { useForm, Controller } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import type { VendorCtx } from '@/components/layout/VendorLayout'
import { outletSettingsSchema, type OutletSettingsValues } from '@/schemas/vendor'
import { updateOutlet } from '@/services/outlets'
import { Field, inputCls } from '@/components/common/AuthShell'
import { Button } from '@/components/ui/button'

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']

export default function VendorSettings() {
  const { outlet } = useOutletContext<VendorCtx>()
  const qc = useQueryClient()
  const { register, control, handleSubmit, watch, formState: { errors, isSubmitting, isDirty } } = useForm<OutletSettingsValues>({
    resolver: zodResolver(outletSettingsSchema),
    defaultValues: { opening_time: outlet.opening_time.slice(0, 5), closing_time: outlet.closing_time.slice(0, 5), operating_days: outlet.operating_days, slot_interval_minutes: outlet.slot_interval_minutes, max_orders_per_slot: outlet.max_orders_per_slot, preparation_capacity: outlet.preparation_capacity, pickup_grace_minutes: outlet.pickup_grace_minutes, is_temporarily_closed: outlet.is_temporarily_closed },
  })
  async function onSubmit(v: OutletSettingsValues) {
    try { await updateOutlet(outlet.id, v); await qc.invalidateQueries({ queryKey: ['vendor-outlets'] }); toast.success('Settings saved. New bookings use them right away.') }
    catch { toast.error('Could not save settings') }
  }
  const closed = watch('is_temporarily_closed')
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-xl space-y-5">
      <h1 className="font-display text-2xl font-bold">Outlet settings</h1>
      <div className={`rounded-xl border p-4 ${closed ? 'border-error/40 bg-error/5' : 'border-border bg-white'}`}>
        <label className="flex items-center gap-3 text-sm font-medium"><input type="checkbox" className="h-4 w-4 accent-[#DC4545]" {...register('is_temporarily_closed')} />Temporarily close outlet</label>
        <p className="mt-1 text-xs text-brown">Students can't book new orders while this is on. Existing orders are not affected.</p></div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Opening time" error={errors.opening_time?.message}><input type="time" className={inputCls} {...register('opening_time')} /></Field>
        <Field label="Closing time" error={errors.closing_time?.message}><input type="time" className={inputCls} {...register('closing_time')} /></Field>
      </div>
      <div><p className="mb-2 text-sm font-medium">Operating days</p>
        <Controller control={control} name="operating_days" render={({ field }) => (
          <div className="flex flex-wrap gap-2">{DAYS.map((d, i) => { const on = field.value.includes(i); return (
            <button key={d} type="button" aria-pressed={on} onClick={() => field.onChange(on ? field.value.filter(x => x !== i) : [...field.value, i].sort())}
              className={`rounded-lg border px-3 py-1.5 text-sm ${on ? 'border-primary bg-primary text-white' : 'border-border bg-white'}`}>{d}</button>) })}</div>)} />
        {errors.operating_days && <p role="alert" className="mt-1 text-xs text-error">{errors.operating_days.message}</p>}</div>
      <div className="grid grid-cols-2 gap-4">
        <Field label="Slot interval"><select className={inputCls} {...register('slot_interval_minutes', { valueAsNumber: true })}>{[5, 10, 15, 20, 30, 60].map(n => <option key={n} value={n}>{n} min</option>)}</select></Field>
        <Field label="Max orders per slot" error={errors.max_orders_per_slot?.message}><input type="number" className={inputCls} {...register('max_orders_per_slot', { valueAsNumber: true })} /></Field>
        <Field label="Kitchen capacity (prep-min per slot)" error={errors.preparation_capacity?.message}><input type="number" className={inputCls} {...register('preparation_capacity', { valueAsNumber: true })} /></Field>
        <Field label="Pickup grace (min)" error={errors.pickup_grace_minutes?.message}><input type="number" className={inputCls} {...register('pickup_grace_minutes', { valueAsNumber: true })} /></Field>
      </div>
      <p className="text-xs text-brown">Changing hours, interval or capacity rebuilds future empty slots. Slots that already have bookings are kept.</p>
      <Button type="submit" disabled={isSubmitting || !isDirty}>{isSubmitting ? 'Saving…' : 'Save settings'}</Button>
    </form>
  )
}
