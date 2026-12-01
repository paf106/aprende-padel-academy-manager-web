import { describe, expect, it, vi } from 'vitest'
import { sameIdentity } from '@/lib/security/identity'
import { principalFromClaims } from './auth'
import { ApiProblem } from './problem'

const ORG = '11111111-1111-4111-8111-111111111111'
const TEACHER = '22222222-2222-4222-8222-222222222222'
const ACCOUNT = '33333333-3333-4333-8333-333333333333'
const STUDENT = '44444444-4444-4444-8444-444444444444'
const claims = (app_metadata: unknown, email: unknown = 'a@b.es') => ({ sub: 'user-1', email, app_metadata })

describe('principalFromClaims', () => {
  it('reads an admin from the organization and the role', async () => {
    expect(await principalFromClaims(claims({ role: 'admin', organization_id: ORG }))).toEqual({
      role: 'admin',
      userId: 'user-1',
      email: 'a@b.es',
      organizationId: ORG,
    })
  })

  it('reads a teacher only with a valid teacher id', async () => {
    const teacher = await principalFromClaims(
      claims({ role: 'teacher', organization_id: ORG, teacher_id: TEACHER }),
    )
    expect(teacher).toMatchObject({ role: 'teacher', teacherId: TEACHER })
    await expect(
      principalFromClaims(claims({ role: 'teacher', organization_id: ORG, teacher_id: 'nope' })),
    ).rejects.toMatchObject({ status: 403 })
  })

  it('uses the student id of the login when it has one', async () => {
    const findStudent = vi.fn()
    const principal = await principalFromClaims(
      claims({ role: 'student', organization_id: ORG, account_id: ACCOUNT, student_id: STUDENT }),
      findStudent,
    )
    expect(principal).toMatchObject({ role: 'student', accountId: ACCOUNT, studentId: STUDENT })
    expect(findStudent).not.toHaveBeenCalled()
  })

  it('falls back to the only student of the account for older logins', async () => {
    const findStudent = vi.fn().mockResolvedValue(STUDENT)
    const principal = await principalFromClaims(
      claims({ role: 'student', organization_id: ORG, account_id: ACCOUNT }),
      findStudent,
    )
    expect(principal).toMatchObject({ studentId: STUDENT })
    expect(findStudent).toHaveBeenCalledWith(ORG, ACCOUNT)
  })

  it('refuses a user without organization, with an unknown role, or with a malformed id', async () => {
    for (const meta of [
      {},
      { role: 'admin' },
      { role: 'admin', organization_id: 'not-a-uuid' },
      { role: 'owner', organization_id: ORG },
      { role: 'student', organization_id: ORG, account_id: 'x' },
    ]) {
      await expect(principalFromClaims(claims(meta))).rejects.toBeInstanceOf(ApiProblem)
    }
    await expect(principalFromClaims(claims(undefined))).rejects.toMatchObject({ status: 403 })
  })

  it('never trusts a role that is not in app_metadata', async () => {
    const forged = { sub: 'user-1', role: 'admin', user_metadata: { role: 'admin', organization_id: ORG } }
    await expect(principalFromClaims(forged)).rejects.toMatchObject({ status: 403 })
  })

  it('leaves the email empty when the token has none', async () => {
    const principal = await principalFromClaims(claims({ role: 'admin', organization_id: ORG }, null))
    expect(principal.email).toBe('')
  })
})

describe('sameIdentity', () => {
  const OTHER = '55555555-5555-4555-8555-555555555555'
  const teacher = {
    role: 'teacher',
    userId: 'u',
    email: '',
    organizationId: ORG,
    teacherId: TEACHER,
  } as const
  const student = {
    role: 'student',
    userId: 'u',
    email: '',
    organizationId: ORG,
    accountId: ACCOUNT,
    studentId: STUDENT,
  } as const

  it('accepts a login that still points at the same teacher, student and account', () => {
    expect(sameIdentity(teacher, { role: 'teacher', organization_id: ORG, teacher_id: TEACHER })).toBe(true)
    expect(
      sameIdentity(student, {
        role: 'student',
        organization_id: ORG,
        account_id: ACCOUNT,
        student_id: STUDENT,
      }),
    ).toBe(true)
  })

  it('refuses a token whose login was moved to another teacher, student or account', () => {
    expect(sameIdentity(teacher, { role: 'teacher', organization_id: ORG, teacher_id: OTHER })).toBe(false)
    expect(
      sameIdentity(student, {
        role: 'student',
        organization_id: ORG,
        account_id: ACCOUNT,
        student_id: OTHER,
      }),
    ).toBe(false)
    expect(
      sameIdentity(student, {
        role: 'student',
        organization_id: ORG,
        account_id: OTHER,
        student_id: STUDENT,
      }),
    ).toBe(false)
  })

  it('compares only the account for a student login that has no student id yet', () => {
    expect(sameIdentity(student, { role: 'student', organization_id: ORG, account_id: ACCOUNT })).toBe(true)
  })
})
