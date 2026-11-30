import { useMemo } from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import toast from 'react-hot-toast'
import { registerSchema } from '@/schemas/auth'
import { getAllowedEmailDomains } from '@/services/settings'
import { useAuth } from '@/contexts/AuthContext'
import { AuthShell, Field, inputCls } from '@/components/common/AuthShell'
import { Button } from '@/components/ui/button'

export default function Register() {
  const { signUp } = useAuth()
  const nav = useNavigate()
  const { data: domains = [] } = useQuery({ queryKey: ['allowed-domains'], queryFn: getAllowedEmailDomains, retry: 1 })
  const schema = useMemo(() => registerSchema(domains), [domains])
  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({ resolver: zodResolver(schema) })
  async function onSubmit(v: { fullName: string; email: string; studentId: string; password: string }) {
    const { error } = await signUp(v.email, v.password, v.fullName, v.studentId)
    if (error) return toast.error(error.message)
    toast.success('Account created. Check your email to confirm, then log in.')
    nav('/login')
  }
  return (
    <AuthShell title="Create your account" subtitle={domains.length ? `Use your college email (${domains.map(d => '@' + d).join(', ')}).` : 'Register with your college email.'}>
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
        <Field label="Full name" error={errors.fullName?.message}><input autoComplete="name" className={inputCls} {...register('fullName')} /></Field>
        <Field label="College email" error={errors.email?.message}><input type="email" autoComplete="email" className={inputCls} {...register('email')} /></Field>
        <Field label="Student ID" error={errors.studentId?.message}><input className={inputCls} {...register('studentId')} /></Field>
        <Field label="Password" error={errors.password?.message}><input type="password" autoComplete="new-password" className={inputCls} {...register('password')} /></Field>
        <Field label="Confirm password" error={errors.confirmPassword?.message}><input type="password" autoComplete="new-password" className={inputCls} {...register('confirmPassword')} /></Field>
        <Button type="submit" className="w-full" disabled={isSubmitting}>{isSubmitting ? 'Creating…' : 'Create account'}</Button>
      </form>
      <p className="mt-6 text-center text-sm text-brown">Already registered? <Link to="/login" className="font-medium text-primary">Log in</Link></p>
    </AuthShell>
  )
}
