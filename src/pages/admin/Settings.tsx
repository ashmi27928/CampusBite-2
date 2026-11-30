import { useEffect, useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useSettings } from '@/hooks/useAdmin'
import { saveSettings } from '@/services/admin'
import { parseDomains, platformSettingsSchema } from '@/schemas/admin'
import { Field, inputCls } from '@/components/common/AuthShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { ErrorState } from '@/components/common/States'

export default function AdminSettings() {
  const { data, isLoading, isError, refetch } = useSettings()
  const qc = useQueryClient()
  const [domains, setDomains] = useState(''), [domErr, setDomErr] = useState('')
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(platformSettingsSchema) })
  useEffect(() => {
    if (!data) return
    setDomains((data.allowed_email_domains ?? '').split(',').filter(Boolean).join(', '))
    reset({ platform_fee_percent: Number(data.platform_fee_percent ?? 0), cancellation_cutoff_minutes: Number(data.cancellation_cutoff_minutes ?? 15), refund_policy: data.refund_policy ?? '' })
  }, [data, reset])
  if (isLoading) return <Skeleton className="h-64" />
  if (isError) return <ErrorState onRetry={() => refetch()} />

  async function onSubmit(v: { platform_fee_percent: number; cancellation_cutoff_minutes: number; refund_policy: string }) {
    const { domains: list, invalid } = parseDomains(domains)
    if (invalid.length) return setDomErr(`Not a valid domain: ${invalid.join(', ')}`)
    setDomErr('')
    try {
      await saveSettings({ allowed_email_domains: list.join(','), platform_fee_percent: String(v.platform_fee_percent), cancellation_cutoff_minutes: String(v.cancellation_cutoff_minutes), refund_policy: v.refund_policy })
      await qc.invalidateQueries({ queryKey: ['admin-settings'] }); await qc.invalidateQueries({ queryKey: ['allowed-domains'] }); toast.success('Settings saved')
    } catch { toast.error('Could not save settings') }
  }
  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="max-w-xl space-y-5">
      <h1 className="font-display text-2xl font-bold">Platform settings</h1>
      <Field label="Allowed college email domains" error={domErr}><input value={domains} onChange={e => setDomains(e.target.value)} placeholder="college.edu, students.college.edu" className={inputCls} /></Field>
      <p className="-mt-3 text-xs text-brown">Comma-separated. Leave empty to allow any email (development only). Applies to new student sign-ups; enforced by the database as well.</p>
      <Field label="Platform fee (% of subtotal)" error={errors.platform_fee_percent?.message}><input type="number" step="0.1" className={inputCls} {...register('platform_fee_percent', { valueAsNumber: true })} /></Field>
      <Field label="Cancellation cutoff (minutes before pickup)" error={errors.cancellation_cutoff_minutes?.message}><input type="number" className={inputCls} {...register('cancellation_cutoff_minutes', { valueAsNumber: true })} /></Field>
      <Field label="Refund policy (shown to students)" error={errors.refund_policy?.message}><textarea rows={3} className={`${inputCls} h-auto py-2`} {...register('refund_policy')} /></Field>
      <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Saving…' : 'Save settings'}</Button>
    </form>
  )
}
