import { describe, expect, it } from 'vitest'
import { isUuid } from '@/lib/core/uuid'

describe('isUuid', () => {
  it('accepts a uuid in either case and refuses anything else', () => {
    expect(isUuid('11111111-1111-4111-8111-111111111111')).toBe(true)
    expect(isUuid('AAAAAAAA-AAAA-4AAA-8AAA-AAAAAAAAAAAA')).toBe(true)
    expect(isUuid('nope')).toBe(false)
    expect(isUuid('11111111-1111-4111-8111-11111111111')).toBe(false)
    expect(isUuid(undefined)).toBe(false)
    expect(isUuid(42)).toBe(false)
  })
})
