import { describe, it, expect } from 'vitest'
import { domainAllowed, registerSchema } from './auth'
describe('college email domain (configurable)', () => {
  it('empty list allows any', () => expect(domainAllowed('a@x.com', [])).toBe(true))
  it('matches case-insensitively', () => expect(domainAllowed('a@College.EDU', ['college.edu'])).toBe(true))
  it('rejects others', () => expect(domainAllowed('a@gmail.com', ['college.edu'])).toBe(false))
  it('register schema rejects mismatched passwords', () => {
    const r = registerSchema([]).safeParse({ fullName: 'Asha K', email: 'a@b.co', studentId: 'S123', password: 'password1', confirmPassword: 'password2' })
    expect(r.success).toBe(false)
  })
})
