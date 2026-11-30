import { z } from 'zod'

export function domainAllowed(email: string, allowed: string[]): boolean {
  if (allowed.length === 0) return true
  const domain = email.split('@')[1]?.toLowerCase()
  return !!domain && allowed.includes(domain)
}

export const loginSchema = z.object({
  email: z.string().email('Enter a valid email'),
  password: z.string().min(1, 'Enter your password'),
})

export function registerSchema(allowedDomains: string[]) {
  return z.object({
    fullName: z.string().trim().min(2, 'Enter your full name'),
    email: z.string().email('Enter a valid email').refine(e => domainAllowed(e, allowedDomains), {
      message: `Use your college email (${allowedDomains.map(d => '@' + d).join(', ')})`,
    }),
    studentId: z.string().trim().min(3, 'Enter your student ID'),
    password: z.string().min(8, 'At least 8 characters'),
    confirmPassword: z.string(),
  }).refine(v => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' })
}

export const emailSchema = z.object({ email: z.string().email('Enter a valid email') })
export const resetSchema = z.object({
  password: z.string().min(8, 'At least 8 characters'),
  confirmPassword: z.string(),
}).refine(v => v.password === v.confirmPassword, { path: ['confirmPassword'], message: 'Passwords do not match' })
