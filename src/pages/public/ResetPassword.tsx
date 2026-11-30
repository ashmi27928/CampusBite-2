import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { resetSchema } from '@/schemas/auth'
import { supabase } from '@/lib/supabase'
import { AuthShell, Field, inputCls } from '@/components/common/AuthShell'
import { Button } from '@/components/ui/button'

export default function ResetPassword() {
  const nav = useNavigate()
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(resetSchema) })
  async function onSubmit(v: { password: string }) {
    const { error } = await supabase.auth.updateUser({ password: v.password })
    if (error) return toast.error(error.message)
    toast.success('Password updated.')
    nav('/login')
  }
  return (
    <AuthShell title="Choose a new password">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="New password" error={errors.password?.message}><input type="password" autoComplete="new-password" className={inputCls} {...register('password')} /></Field>
        <Field label="Confirm password" error={errors.confirmPassword?.message}><input type="password" autoComplete="new-password" className={inputCls} {...register('confirmPassword')} /></Field>
        <Button type="submit" className="w-full" disabled={isSubmitting}>Update password</Button>
      </form>
    </AuthShell>
  )
}
