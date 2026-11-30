import { z } from 'zod'

export const outletFormSchema = z.object({
  name: z.string().trim().min(2, 'Enter a name').max(80),
  description: z.string().trim().max(300).optional(),
  location: z.string().trim().min(2, 'Enter a location'),
  opening_time: z.string().regex(/^\d{2}:\d{2}/, 'Required'),
  closing_time: z.string().regex(/^\d{2}:\d{2}/, 'Required'),
  is_active: z.boolean(),
}).refine(v => v.closing_time.slice(0, 5) > v.opening_time.slice(0, 5), { path: ['closing_time'], message: 'Closing must be after opening' })
export type OutletFormValues = z.infer<typeof outletFormSchema>

export const vendorFormSchema = z.object({
  full_name: z.string().trim().min(2, 'Enter a name'),
  email: z.string().email('Enter a valid email'),
  outlet_id: z.string().optional(),
})

/** Normalises "College.EDU, @other.edu ,," -> ['college.edu','other.edu'] and rejects malformed entries. */
export function parseDomains(input: string): { domains: string[]; invalid: string[] } {
  const parts = input.split(/[,\s]+/).map(s => s.trim().toLowerCase().replace(/^@/, '')).filter(Boolean)
  const ok = /^[a-z0-9]([a-z0-9-]*[a-z0-9])?(\.[a-z0-9]([a-z0-9-]*[a-z0-9])?)+$/
  return { domains: [...new Set(parts.filter(p => ok.test(p)))], invalid: parts.filter(p => !ok.test(p)) }
}

export const platformSettingsSchema = z.object({
  platform_fee_percent: z.number({ error: 'Enter a number' }).min(0).max(20, 'Max 20%'),
  cancellation_cutoff_minutes: z.number({ error: 'Enter a number' }).int().min(0).max(240),
  refund_policy: z.string().trim().min(10, 'Describe the policy').max(500),
})
