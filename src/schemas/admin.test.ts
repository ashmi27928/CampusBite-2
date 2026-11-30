import { describe, it, expect } from 'vitest'
import { parseDomains, outletFormSchema, platformSettingsSchema } from './admin'
describe('parseDomains', () => {
  it('normalises case, @, commas, dupes', () => expect(parseDomains('College.EDU, @other.edu ,, college.edu').domains).toEqual(['college.edu', 'other.edu']))
  it('flags malformed', () => expect(parseDomains('good.edu, nodot, bad@x.com').invalid).toEqual(['nodot', 'bad@x.com']))
  it('empty is allowed (means any domain)', () => expect(parseDomains('')).toEqual({ domains: [], invalid: [] }))
})
describe('forms', () => {
  it('outlet closing must follow opening', () => expect(outletFormSchema.safeParse({ name: 'T Cafe', location: 'Plaza', opening_time: '10:00', closing_time: '09:00', is_active: true }).success).toBe(false))
  it('fee capped at 20', () => expect(platformSettingsSchema.safeParse({ platform_fee_percent: 50, cancellation_cutoff_minutes: 10, refund_policy: 'Refund within 5 days.' }).success).toBe(false))
})
