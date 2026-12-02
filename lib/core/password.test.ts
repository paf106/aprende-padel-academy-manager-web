import { describe, expect, it } from 'vitest'
import { passwordSchema } from '@/lib/core/password'

describe('passwordSchema', () => {
  it('asks for 10 characters with lower case, upper case and digits', () => {
    expect(passwordSchema.safeParse('Abcdefgh12').success).toBe(true)
    expect(passwordSchema.safeParse('Abcdefg12').success).toBe(false)
    expect(passwordSchema.safeParse('abcdefghij1').success).toBe(false)
    expect(passwordSchema.safeParse('ABCDEFGHIJ1').success).toBe(false)
    expect(passwordSchema.safeParse('Abcdefghijk').success).toBe(false)
  })
})
