import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import toast from 'react-hot-toast'
import { useAuth } from '@/contexts/AuthContext'
import { updateOwnName } from '@/services/student'
import { supabase } from '@/lib/supabase'
import { resetSchema } from '@/schemas/auth'
import { Field, inputCls } from '@/components/common/AuthShell'
import { Button } from '@/components/ui/button'

const nameSchema = z.object({ full_name: z.string().trim().min(2, 'Enter your name').max(100) })

export default function Profile() {
  const { profile, user, refreshProfile } = useAuth()
  const n = useForm({ resolver: zodResolver(nameSchema), values: { full_name: profile?.full_name ?? '' } })
  const p = useForm({ resolver: zodResolver(resetSchema) })
  async function saveName(v: { full_name: string }) {
    try { await updateOwnName(user!.id, v.full_name); await refreshProfile(); toast.success('Name updated') } catch { toast.error('Could not update name') }
  }
  async function savePassword(v: { password: string }) {
    const { error } = await supabase.auth.updateUser({ password: v.password })
    if (error) return toast.error(error.message)
    toast.success('Password changed'); p.reset()
  }
  return (
    <div className="mx-auto max-w-xl space-y-8 p-4">
      <h1 className="font-display text-2xl font-bold">Profile</h1>
      <form onSubmit={n.handleSubmit(saveName)} noValidate className="space-y-4 rounded-xl border border-border bg-white p-4">
        <Field label="Full name" error={n.formState.errors.full_name?.message}><input className={inputCls} {...n.register('full_name')} /></Field>
        <Field label="College email"><input readOnly value={profile?.email ?? ''} className={`${inputCls} bg-cream`} /></Field>
        <Field label="Student ID"><input readOnly value={profile?.student_id ?? '—'} className={`${inputCls} bg-cream`} /></Field>
        <Button type="submit" disabled={n.formState.isSubmitting || !n.formState.isDirty}>Save name</Button>
      </form>
      <form onSubmit={p.handleSubmit(savePassword)} noValidate className="space-y-4 rounded-xl border border-border bg-white p-4">
        <h2 className="font-display font-semibold">Change password</h2>
        <Field label="New password" error={p.formState.errors.password?.message}><input type="password" autoComplete="new-password" className={inputCls} {...p.register('password')} /></Field>
        <Field label="Confirm password" error={p.formState.errors.confirmPassword?.message}><input type="password" autoComplete="new-password" className={inputCls} {...p.register('confirmPassword')} /></Field>
        <Button type="submit" disabled={p.formState.isSubmitting}>Update password</Button>
      </form>
    </div>
  )
}
