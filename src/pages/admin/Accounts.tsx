import { useState } from 'react'
import { format } from 'date-fns'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQueryClient } from '@tanstack/react-query'
import toast from 'react-hot-toast'
import { useAdminOutlets, useOutletVendors, useProfiles } from '@/hooks/useAdmin'
import { createVendorAccount, setAccountActive } from '@/services/admin'
import { vendorFormSchema } from '@/schemas/admin'
import { useAuth } from '@/contexts/AuthContext'
import { Field, inputCls } from '@/components/common/AuthShell'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { EmptyState, ErrorState } from '@/components/common/States'
import type { Profile, UserRole } from '@/types/database'

function AccountTable({ role, extra }: { role: UserRole; extra?: (p: Profile) => React.ReactNode }) {
  const { data, isLoading, isError, refetch } = useProfiles(role)
  const { user } = useAuth(), qc = useQueryClient()
  const [q, setQ] = useState('')
  async function toggle(p: Profile) {
    try { await setAccountActive(p.id, !p.is_active); toast.success(p.is_active ? 'Account suspended' : 'Account reactivated'); qc.invalidateQueries({ queryKey: ['admin-profiles', role] }) }
    catch { toast.error('Could not update account') }
  }
  if (isLoading) return <Skeleton className="h-48" />
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />
  const rows = data.filter(p => `${p.full_name} ${p.email} ${p.student_id ?? ''}`.toLowerCase().includes(q.toLowerCase()))
  return (
    <div className="space-y-3">
      <input value={q} onChange={e => setQ(e.target.value)} placeholder="Search name, email or ID" aria-label="Search accounts" className="h-10 w-full max-w-sm rounded-lg border border-border bg-white px-3 text-sm outline-none focus:border-primary" />
      {!rows.length ? <EmptyState title={data.length ? 'No matches' : `No ${role}s yet`} /> : (
        <div className="overflow-x-auto rounded-xl border border-border bg-white"><table className="w-full min-w-[600px] text-left text-sm">
          <thead className="border-b border-border bg-cream text-xs text-brown"><tr>{['Name', 'Email', role === 'student' ? 'Student ID' : 'Outlet(s)', 'Joined', 'Status', ''].map(h => <th key={h} scope="col" className="px-3 py-2 font-medium">{h}</th>)}</tr></thead>
          <tbody className="divide-y divide-border">{rows.map(p => (
            <tr key={p.id}><td className="px-3 py-2 font-medium">{p.full_name}</td><td className="px-3 py-2">{p.email}</td>
              <td className="px-3 py-2">{role === 'student' ? p.student_id ?? '—' : extra?.(p)}</td>
              <td className="whitespace-nowrap px-3 py-2 text-brown">{format(new Date(p.created_at), 'd MMM yyyy')}</td>
              <td className="px-3 py-2"><span className={`rounded-full px-2 py-0.5 text-xs ${p.is_active ? 'bg-success/10 text-success' : 'bg-error/10 text-error'}`}>{p.is_active ? 'Active' : 'Suspended'}</span></td>
              <td className="px-3 py-2">{p.id !== user?.id && <Button size="sm" variant={p.is_active ? 'secondary' : 'primary'} onClick={() => toggle(p)}>{p.is_active ? 'Suspend' : 'Reactivate'}</Button>}</td></tr>))}</tbody></table></div>)}
    </div>
  )
}

export function AdminStudents() {
  return <div className="space-y-4"><h1 className="font-display text-2xl font-bold">Students</h1><AccountTable role="student" />
    <p className="text-xs text-brown">Suspended students can no longer place orders.</p></div>
}

export function AdminVendors() {
  const outlets = useAdminOutlets(), links = useOutletVendors(), qc = useQueryClient()
  const { register, handleSubmit, reset, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(vendorFormSchema) })
  async function onSubmit(v: { full_name: string; email: string; outlet_id?: string }) {
    try {
      const r = await createVendorAccount({ ...v, outlet_id: v.outlet_id || undefined })
      toast.success(r.email_sent ? 'Vendor created. A set-password email was sent.' : 'Vendor created, but the email could not be sent. Use "Forgot password" for them.')
      reset(); qc.invalidateQueries({ queryKey: ['admin-profiles', 'vendor'] }); qc.invalidateQueries({ queryKey: ['admin-outlet-vendors'] })
    } catch (e) { toast.error((e as { message?: string }).message ?? 'Could not create vendor') }
  }
  return (
    <div className="space-y-6">
      <h1 className="font-display text-2xl font-bold">Vendors</h1>
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-3 rounded-xl border border-border bg-white p-4 sm:grid-cols-2 lg:grid-cols-4 lg:items-end">
        <Field label="Full name" error={errors.full_name?.message}><input className={inputCls} {...register('full_name')} /></Field>
        <Field label="Email" error={errors.email?.message}><input type="email" className={inputCls} {...register('email')} /></Field>
        <Field label="Outlet (optional)"><select className={inputCls} {...register('outlet_id')}><option value="">None yet</option>{outlets.data?.map(o => <option key={o.id} value={o.id}>{o.name}</option>)}</select></Field>
        <Button type="submit" disabled={isSubmitting}>{isSubmitting ? 'Creating…' : 'Create vendor'}</Button>
      </form>
      <AccountTable role="vendor" extra={p => links.data?.filter(l => l.user_id === p.id).map(l => outlets.data?.find(o => o.id === l.outlet_id)?.name).filter(Boolean).join(', ') || '—'} />
    </div>
  )
}
