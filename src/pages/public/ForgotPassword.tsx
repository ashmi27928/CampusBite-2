import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link } from 'react-router-dom'
import { CheckCircle2 } from 'lucide-react'
import { emailSchema } from '@/schemas/auth'
import { supabase } from '@/lib/supabase'
import { AuthShell, Field, inputCls } from '@/components/common/AuthShell'
import { Button } from '@/components/ui/button'

export default function ForgotPassword() {
  const [sent, setSent] = useState(false)
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(emailSchema) })
  async function onSubmit({ email }: { email: string }) {
    await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` })
    setSent(true) // same response whether or not the account exists (no account enumeration)
  }
  return (
    <AuthShell title="Reset your password" subtitle="We'll email you a reset link.">
      {sent ? (
        <div className="flex gap-3 rounded-lg bg-success/10 p-4 text-sm"><CheckCircle2 className="h-5 w-5 shrink-0 text-success" />If that email is registered, a reset link is on its way.</div>
      ) : (
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
          <Field label="College email" error={errors.email?.message}><input type="email" className={inputCls} {...register('email')} /></Field>
          <Button type="submit" className="w-full" disabled={isSubmitting}>Send reset link</Button>
        </form>
      )}
      <p className="mt-6 text-center text-sm"><Link to="/login" className="text-primary">Back to log in</Link></p>
    </AuthShell>
  )
}
