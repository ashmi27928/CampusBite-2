import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import toast from 'react-hot-toast'
import type { z } from 'zod'
import { loginSchema } from '@/schemas/auth'
import { useAuth } from '@/contexts/AuthContext'
import { AuthShell, Field, inputCls } from '@/components/common/AuthShell'
import { Button } from '@/components/ui/button'

type Values = z.infer<typeof loginSchema>

export default function Login() {
  const { signIn } = useAuth()
  const nav = useNavigate()
  const from = (useLocation().state as { from?: string } | null)?.from
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm<Values>({ resolver: zodResolver(loginSchema) })
  async function onSubmit(v: Values) {
    const { error } = await signIn(v.email, v.password)
    if (error) return toast.error(error.message === 'Invalid login credentials' ? 'Incorrect email or password.' : error.message)
    nav(from ?? '/', { replace: true }) // RedirectIfAuthed sends each role to its own home
  }
  return (
    <AuthShell title="Welcome back" subtitle="Log in to order ahead and skip the queue.">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="College email" error={errors.email?.message}><input type="email" autoComplete="email" className={inputCls} {...register('email')} /></Field>
        <Field label="Password" error={errors.password?.message}><input type="password" autoComplete="current-password" className={inputCls} {...register('password')} /></Field>
        <div className="text-right text-sm"><Link to="/forgot-password" className="text-primary hover:underline">Forgot password?</Link></div>
        <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? 'Logging in…' : 'Log in'}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-brown">New here? <Link to="/register" className="font-medium text-primary">Create an account</Link></p>
    </AuthShell>
  )
}
